BEGIN;

-- The top-level Chrome folders published on /bookmarks, matching the list in src/pages/bookmarks.astro.
-- Everything inside a listed folder is enriched and indexed, whatever its subfolders are called.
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
        'AI', 'Tech & Engineering', 'Data Science & Machine Learning', 'Startups & Business',
        'Research', 'Design & Creative', 'Education', 'Journalism',
        'Scholarships', 'Universities', 'Archive', 'Web3'
    )
    UNION ALL
    SELECT b.id, b.type, b.url
    FROM public.chrome_bookmarks b JOIN tree t ON b.parent_id = t.id
    WHERE t.type = 'folder'
)
SELECT id AS item_id, url AS source_key, NULL::TEXT AS source_revision, url AS source_url
FROM tree WHERE type IS DISTINCT FROM 'folder' AND nullif(btrim(url), '') IS NOT NULL;

COMMIT;
