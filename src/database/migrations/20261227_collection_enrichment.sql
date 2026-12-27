BEGIN;

-- NULL means the existing row still needs a GitHub visibility check.
ALTER TABLE public.github_stars ADD COLUMN IF NOT EXISTS is_public BOOLEAN;

CREATE SCHEMA IF NOT EXISTS collection_enrichment;
REVOKE ALL ON SCHEMA collection_enrichment FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS collection_enrichment.reading_list (
    item_id INTEGER PRIMARY KEY REFERENCES public.reading_list(id) ON DELETE CASCADE,
    source_key TEXT NOT NULL,
    source_revision TEXT,
    status TEXT NOT NULL CHECK (status IN ('enriched', 'fallback', 'failed')),
    reason TEXT,
    last_attempt_at TIMESTAMPTZ NOT NULL,
    last_success_at TIMESTAMPTZ,
    next_attempt_at TIMESTAMPTZ NOT NULL,
    page_title TEXT,
    page_description TEXT,
    resolved_url TEXT,
    article_text TEXT
);

CREATE TABLE IF NOT EXISTS collection_enrichment.chrome_bookmarks (
    LIKE collection_enrichment.reading_list INCLUDING CONSTRAINTS INCLUDING INDEXES,
    FOREIGN KEY (item_id) REFERENCES public.chrome_bookmarks(id) ON DELETE CASCADE
);
ALTER TABLE collection_enrichment.chrome_bookmarks DROP COLUMN IF EXISTS article_text;

CREATE TABLE IF NOT EXISTS collection_enrichment.github_stars (
    item_id BIGINT PRIMARY KEY REFERENCES public.github_stars(repo_id) ON DELETE CASCADE,
    source_key TEXT NOT NULL,
    source_revision TEXT,
    status TEXT NOT NULL CHECK (status IN ('enriched', 'fallback', 'failed', 'ineligible')),
    reason TEXT,
    last_attempt_at TIMESTAMPTZ NOT NULL,
    last_success_at TIMESTAMPTZ,
    next_attempt_at TIMESTAMPTZ NOT NULL,
    readme_text TEXT,
    readme_etag TEXT,
    repository_public BOOLEAN
);

CREATE OR REPLACE VIEW collection_enrichment.reading_list_sources AS
SELECT id AS item_id, url AS source_key, NULL::TEXT AS source_revision, url AS source_url
FROM public.reading_list;

CREATE OR REPLACE VIEW collection_enrichment.github_stars_sources AS
SELECT repo_id AS item_id, json_build_array(full_name, html_url)::TEXT AS source_key,
       extract(epoch FROM pushed_at)::TEXT AS source_revision, full_name AS source_url
FROM public.github_stars
WHERE is_public IS DISTINCT FROM FALSE;

-- Match the display roots and top-level folder allowlist in src/pages/bookmarks.astro.
CREATE OR REPLACE VIEW collection_enrichment.chrome_bookmarks_sources AS
WITH RECURSIVE roots AS (
    SELECT DISTINCT ON (source) id
    FROM public.chrome_bookmarks
    WHERE parent_id IS NULL AND type = 'folder' AND source IN ('bookmark_bar', 'other')
    ORDER BY source, id DESC
), tree AS (
    SELECT b.id, b.type, b.url
    FROM public.chrome_bookmarks b JOIN roots r ON b.parent_id = r.id
    WHERE b.type = 'folder' AND b.name IN (
        'AI', 'Tech & Engineering', 'Coding Games', 'No-Code', 'Data Science & Machine Learning',
        'Startups & Business', 'Research', 'Academic Tools', 'Reference/Citation Map',
        'Digital Humanities', 'Media Analytics', 'Design & Creative', 'Education', 'Journalism'
    )
    UNION ALL
    SELECT b.id, b.type, b.url
    FROM public.chrome_bookmarks b JOIN tree t ON b.parent_id = t.id
    WHERE t.type = 'folder'
)
SELECT id AS item_id, url AS source_key, NULL::TEXT AS source_revision, url AS source_url
FROM tree WHERE type IS DISTINCT FROM 'folder' AND nullif(btrim(url), '') IS NOT NULL;

-- Normal syncs only touch enrichment when a source identity or eligibility changes.
CREATE OR REPLACE FUNCTION collection_enrichment.invalidate_source()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_TABLE_NAME = 'reading_list' THEN
        DELETE FROM collection_enrichment.reading_list WHERE item_id = NEW.id;
    ELSIF TG_TABLE_NAME = 'github_stars' THEN
        DELETE FROM collection_enrichment.github_stars WHERE item_id = NEW.repo_id;
    ELSE
        DELETE FROM collection_enrichment.chrome_bookmarks e
        WHERE NOT EXISTS (
            SELECT 1 FROM collection_enrichment.chrome_bookmarks_sources s
            WHERE s.item_id = e.item_id AND s.source_key = e.source_key
        );
    END IF;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE TRIGGER invalidate_reading_enrichment
AFTER UPDATE OF url ON public.reading_list
FOR EACH ROW WHEN (OLD.url IS DISTINCT FROM NEW.url)
EXECUTE FUNCTION collection_enrichment.invalidate_source();

CREATE OR REPLACE TRIGGER invalidate_star_enrichment
AFTER UPDATE OF full_name, html_url, is_public ON public.github_stars
FOR EACH ROW WHEN (
    OLD.full_name IS DISTINCT FROM NEW.full_name OR OLD.html_url IS DISTINCT FROM NEW.html_url
    OR (NEW.is_public IS FALSE AND OLD.is_public IS DISTINCT FROM FALSE)
)
EXECUTE FUNCTION collection_enrichment.invalidate_source();

CREATE OR REPLACE TRIGGER invalidate_bookmark_enrichment
AFTER UPDATE OF url, name, type, parent_id, source ON public.chrome_bookmarks
FOR EACH ROW WHEN (
    OLD.url IS DISTINCT FROM NEW.url OR OLD.type IS DISTINCT FROM NEW.type
    OR OLD.parent_id IS DISTINCT FROM NEW.parent_id
    OR (OLD.type = 'folder' AND (OLD.name IS DISTINCT FROM NEW.name OR OLD.source IS DISTINCT FROM NEW.source))
)
EXECUTE FUNCTION collection_enrichment.invalidate_source();

-- Keep the display description in its source table and use it when there is no README.
CREATE OR REPLACE VIEW collection_enrichment.github_star_content AS
SELECT s.repo_id, coalesce(e.readme_text, s.description) AS content_text
FROM public.github_stars s
JOIN collection_enrichment.github_stars e ON e.item_id = s.repo_id
WHERE s.is_public IS DISTINCT FROM FALSE AND e.repository_public IS TRUE;

ALTER TABLE collection_enrichment.reading_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_enrichment.github_stars ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_enrichment.chrome_bookmarks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA collection_enrichment FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION collection_enrichment.invalidate_source() FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
