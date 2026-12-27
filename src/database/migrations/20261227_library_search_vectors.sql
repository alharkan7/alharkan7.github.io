BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '2min';

-- Store the parsed form of long text so library searches do not re-tokenize it on every request.
-- A tsvector is limited to 1 MB. READMEs are capped by the worker, and articles are capped here.
ALTER TABLE collection_enrichment.reading_list ADD COLUMN IF NOT EXISTS article_search TSVECTOR
    GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, left(coalesce(article_text, ''), 500000))) STORED;
ALTER TABLE collection_enrichment.github_stars ADD COLUMN IF NOT EXISTS readme_search TSVECTOR
    GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, coalesce(readme_text, ''))) STORED;

COMMIT;
