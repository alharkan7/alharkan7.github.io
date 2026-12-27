# Collection enrichment instructions

Prepare the Reading List, GitHub Stars, and Bookmarks collections for unified search. Extend the existing Supabase schema, backfill the content, and connect enrichment to the existing sync paths. Stop after the structured content is in Supabase. The shared index, embeddings, Search UI, and Ask UI are covered by the [unified search plan](./collection-search-plan.md).

## Content to collect

| Collection | Instructions | Suggested fields |
| --- | --- | --- |
| [Reading List](../src/pages/readings.astro) · `reading_list` | Fetch each saved URL and store the full main article or page text. Preserve headings and useful structure. For inaccessible or unsupported pages, retain the saved title and URL, collect page metadata where available, and record the extraction outcome. | `article_text`, `page_title`, `page_description`, `resolved_url` |
| [GitHub Stars](../src/pages/stars.astro) · `github_stars` | Fetch the default README for each eligible public repository. Use its text as the primary content and fall back to the existing repo description when the README is missing, empty, or unavailable. Keep the existing description for display. | `readme_text`, `readme_etag`. Reuse `description`. |
| [Bookmarks](../src/pages/bookmarks.astro) · `chrome_bookmarks` | Fetch the page title and meta description for URL entries under the folders the page currently exposes. Preserve the saved bookmark name and folder tree. Reuse fetches for URLs that also appear in the Reading List. | `page_title`, `page_description`, `resolved_url` |

Track enrichment status and the last successful fetch time for each item. Distinguish a successful extraction, a metadata-only fallback, and a retryable failure.

## Schema and backfill

1. Inspect the live schema and current page and importer queries before designing the migration. Keep existing IDs, URLs, and importer behavior. Use additive SQL and record the changes in [the repository schema](../src/database/schema.sql). Coordinate edits to that shared file with whoever is working on the ebook catalog or other collections.
2. Check Supabase grants and Data API exposure before applying schema changes. Keep full articles and README text server-side. If a source table is publicly readable, use a private companion table keyed by its existing item ID or verify that column grants protect the new fields while preserving current page queries.
3. Implement a rerunnable worker with dry-run and per-source limit options. Use the existing item IDs for upserts. Cache shared URL fetches and use conditional README requests where supported. Record failures without discarding a previous successful fetch on transient errors. Clear stale enrichment when an item is removed, loses eligibility, or points to a different source.
4. Apply the migration and run a small backfill first. Inspect extraction quality, access controls, and fallback behavior before processing the full set. Fetch only accessible content, bound request time and response size, and reject redirects to private network destinations.
5. Pick up changes asynchronously after the [daily curation workflow](../.github/workflows/update_curated_db.yml) and local Chrome syncs. The importers should be able to commit without waiting on enrichment. Tie refreshes to new items, relevant source changes, or scheduled rechecks so every daily upsert does not trigger a fresh request.

## Handoff

- Report counts by collection for eligible, enriched, fallback, and failed items, with the main reasons for incomplete coverage.
- Spot-check full article extraction, README priority and description fallback, and bookmark title and description. Verify that current pages still query successfully and that public clients cannot read full article or README text.
- Rerun a completed batch to verify that it creates no duplicate records and preserves existing values when a fetch fails. Provide the migration location, worker command, and schedule or trigger used for incremental enrichment.
