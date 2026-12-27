# Collection enrichment

The [database migration](../src/database/migrations/20261227_collection_enrichment.sql) adds the private `collection_enrichment` schema and links its rows to the existing collection IDs. Apply the migration using the project’s server-side PostgreSQL connection before enabling the job, then apply the [search vector migration](../src/database/migrations/20261227_library_search_vectors.sql), which the library search endpoint requires. The same schema is recorded in [schema.sql](../src/database/schema.sql). The private schema is outside the Supabase Data API and its grants exclude API roles. The worker uses the importer’s server-side database credentials.

From the repository root, install the worker dependencies in the same Python 3.10+ environment as the Chrome importer.

```sh
python -m pip install -r scripts/os-bookmarks/requirements.txt -r scripts/collection-enrichment/requirements.txt
python scripts/collection-enrichment/enrich.py --dry-run --limit 8
python scripts/collection-enrichment/enrich.py --limit 8
python scripts/collection-enrichment/enrich.py
python scripts/collection-enrichment/enrich.py --report
```

The worker reads the existing `SUPABASE_DB_*` environment variables and `GH_TOKEN` or `GITHUB_TOKEN` from the environment or the repository’s `.env`. A limit applies to each selected collection. Repeat `--source` to choose collections by table name. Use `--force` with a small limit to recheck items ahead of their scheduled refresh. Dry runs make real fetches in a read-only database session.

The [curation workflow](../.github/workflows/update_curated_db.yml) runs enrichment in a dependent job after the daily 01:00 UTC sync and after manual workflow runs. The Chrome bookmark importer starts a detached worker for bookmarks and the Reading List after a successful sync, with output in `${XDG_STATE_HOME:-$HOME/.local/state}/collection-enrichment/chrome.log`. Reading List imports outside this script are picked up by the daily job. Existing source writes keep their IDs and deletion behavior.

New items and changed source URLs are due immediately. GitHub pushes also make a README due, and rechecks send the last saved ETag. Successful GitHub items are refreshed after 30 days and successful web items after 90 days. Fallbacks are rechecked after 14 days, retryable failures after one day, and repositories whose eligibility was lost after seven days if the importer still lists them as candidates. Transient failures retain previously fetched content and its successful fetch time. A later run can resume a partial batch because writes use source IDs and commit in batches.

`reading_list` keeps extracted article Markdown and page metadata. `chrome_bookmarks` keeps page metadata, and a complete result has both title and description. Both use one fetch per shared URL in a batch, and bookmarks can reuse fresh Reading List metadata from an earlier batch. `github_star_content` supplies the README or the existing description for repositories confirmed public. Saved titles, names, URLs, and folders remain on the source records.

## Cloudflare AI Search index

Use the private, upload-only `library-pilot` instance in the `default` namespace. The sync covers every eligible item in the five collections and every ebook catalog row. It reads the enriched article text, the first 4,000 characters of each public GitHub README or its description, and bookmark metadata from Supabase. Videos use their saved title and channel. Tweets use the saved post text. Ebook PDFs come from the catalog's existing `gs://raihankalla-library/ebooks/` references. The script checks the file SHA-256 before extracting PDF text and uses local OCR for image-only scans. A PDF that disallows copying is represented by its catalog metadata.

Use [the Cloudflare CLI](https://developers.cloudflare.com/ai-search/cli-commands/) to create a private managed-upload instance with text metadata fields named `collection`, `title`, and `source_url`. Enable the hybrid index and leave the public endpoint disabled. Then run the uploader with `CLOUDFLARE_ACCOUNT_ID` set or supply `--account`. The account's `CLOUDFLARE_API_TOKEN` can be set in the environment. For an interactive local pilot, the script can also reuse an existing `wrangler login` with AI Search access. The worker uses the `hobby-ebooks` gcloud configuration by default. Poppler and Tesseract must be installed locally.

```sh
python scripts/collection-enrichment/cloudflare_sync.py --dry-run
python scripts/collection-enrichment/cloudflare_sync.py
python scripts/collection-enrichment/cloudflare_sync.py --status
```

Document keys combine the collection name and source ID. Each upload stores a hash of its text and metadata as `revision`, so a run uploads only new or changed items, replaces them in place, and removes items that are no longer eligible. Stop it at any time and run it again to resume. Items Cloudflare is still processing are skipped until the next run. Ebooks are uploaded only when missing. The sync stops before removing more than 10% of a collection (or 25 items, if larger) unless `--allow-removals` is set. Requests are spaced to stay below Cloudflare's limit of 1,200 per five minutes, so a full index takes over an hour. `--dry-run` also estimates billed tokens and needs `tiktoken`.

The daily workflow runs this sync after enrichment. It skips the step until the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets exist, and leaves out ebooks until `GCS_LIBRARY_KEY` does too.

### Ebooks

Upload a PDF to `gs://raihankalla-library/ebooks/`, named `Title - Author.pdf` or `Title (Author).pdf`. The daily workflow runs `import_ebooks.py` before the sync. It adds a catalog row for each new PDF, taking details from the file name and then the PDF itself. New rows appear on the public `/books` page. Existing titles and other catalog details are never overwritten.

- **Renamed file:** the row is linked to the new name.
- **Replaced file:** the row gets the new checksum and the text is indexed again. A replacement is noticed when its size in bytes changes.
- **Deleted file:** the row stays, and only its catalog details remain searchable. To remove a book completely, delete both the PDF and the row.
- **Corrected title:** the next sync indexes the book again.
- **Duplicate or unreadable file:** it is reported in the log and not added.

The import stops if many cataloged files vanish at once, unless `--allow-missing` is set. `GCS_LIBRARY_KEY` holds the JSON key of a Google Cloud service account with only the Storage Object Viewer role on this bucket. To run both steps locally:

```sh
python scripts/collection-enrichment/import_ebooks.py --dry-run
python scripts/collection-enrichment/import_ebooks.py
python scripts/collection-enrichment/cloudflare_sync.py --source ebooks
```

`/library` has two modes. **Search** is public and ranks keyword matches over the whole library with Postgres, then blends in Cloudflare vector matches scoring at least 0.6. Semantic matches only cover items uploaded to the instance. Quoted phrases, `-exclusions`, and `OR` use keywords alone. If Cloudflare is slow, over the per-instance call cap, or unavailable, Search returns keyword results. **Ask** is owner-only and answers from the Cloudflare index.

To enable both, set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_SEARCH_INSTANCE=library-pilot` in the server environment. In local development the UI can use the existing Wrangler login. Provide the server-side `CLOUDFLARE_API_TOKEN` on deployed previews and production. Open `/library` and choose **Search** or **Ask**. Collection filters are applied by Cloudflare before retrieval in both modes, and Search only requests ebooks for the signed-in owner. Ask uses recent turns for follow-up retrieval, and displays the source links returned with the answer. Test ebook and mixed-source queries when the item status reports all documents indexed. For unattended use, use an account-scoped API token with AI Search Edit and Run permissions and keep it in the deployment or CI secret store. [Items API](https://developers.cloudflare.com/ai-search/api/items/rest-api/) · [Search and chat API](https://developers.cloudflare.com/ai-search/api/search/rest-api/)

The initial pilot indexed 85 documents and 2,299 chunks. It includes 15 videos, 15 bookmarks, 15 GitHub stars, 15 readings, 15 tweets, and 10 ebooks. Eight ebooks supplied a PDF text layer, *How to Solve It* was OCRed locally, and *Physics and Philosophy* supplied catalog metadata because its PDF disallows copying. Live checks returned the expected document with each individual collection filter, kept mixed results within Bookmarks and Reading List, and returned ebook evidence for both a question about Pólya’s method and a follow-up. The local pilot endpoint rejected anonymous requests.
