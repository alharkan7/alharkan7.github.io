# Library search

How `/library` finds things across the saved videos, bookmarks, GitHub stars, reading list, tweets, and ebooks. Last checked against the code on **December 27, 2026**.

- **Search** is public. It ranks keyword matches from Supabase and blends in matches by meaning from Cloudflare AI Search.
- **Ask** is public when Cloudflare AI Search is configured. It answers questions from the same index and cites its sources.

## Status

### Done

- [x] Text enrichment for articles, READMEs, and bookmark pages, stored in Supabase
- [x] Keyword search with relevance ranking
- [x] Semantic matches blended into Search, with a keyword-only fallback
- [x] Ask, with numbered citations and follow-up questions
- [x] Collection filters in both modes
- [x] Full index: 15,566 items (7,682 tweets, 4,846 videos, 1,657 bookmarks, 1,170 stars, 201 readings, 10 ebooks)
- [x] Resumable sync that adds, updates, and removes items
- [x] Ebook import from the storage bucket, tested with a temporary database and a fake bucket
- [x] Daily workflow steps for the ebook import and the sync
- [x] Reading list sync that sends only changes, with public writes to the table removed

### To switch on

- [ ] Merge the work to `main`. The live site has no `/library` page yet, and scheduled workflows only run from `main`.
- [ ] Add the [GitHub secrets](#settings). Until then the import and sync steps skip themselves.
- [ ] Add the [Vercel variables](#settings).
- [ ] Run the workflow once by hand and check both new steps.

### Not done

- [ ] **Speed.** A new search takes roughly 3 to 5 seconds locally and a repeat about 1.3 seconds. The target was under 1 second.
- [ ] **Evaluation.** There is no fixed set of test queries yet, only spot checks.
- [ ] **Spending cap.** Semantic calls are limited per minute on each server instance, with no monthly limit.
- [ ] **Vague follow-ups in Ask.** "Why does the second one work?" can be misread. Naming the topic helps.
- [ ] **Duplicate links.** A URL saved in two collections appears twice.
- [ ] **Page-level citations and opening a book from the site.**

### Changed from the original plan

| Planned | Built | Why |
| --- | --- | --- |
| Embeddings in Supabase with pgvector and Gemini | Cloudflare AI Search | It creates the embeddings itself, and the available Gemini key was refused. |
| Job queue with database triggers | A sync that compares every item with the index | It needs no extra tables and repairs itself on each run. |
| Checks every 15 minutes | Once a day | The importers run daily. |
| Ebooks hidden from visitors | The ebook catalog is public on `/books` and searchable in `/library` | Library search includes all six collections. |

The [original plan](archive/collection-search-plan.md) keeps the research, tool comparison, and pricing.

## How it works

```text
YouTube, GitHub, X  -> daily workflow ----\
Chrome bookmarks -> Bookmarks.app --------+-> Supabase tables
Chrome reading list -> extension ---------+         |
PDFs and EPUBs in GCS -> ebook import -----/        |
                                                    v
                             enrichment (articles, READMEs, page details)
                                                    |
                                                    v
                                  sync -> Cloudflare AI Search index

Search -> Supabase keywords + Cloudflare similar items -> one ranked list
Ask    -> Cloudflare passages -> language model -> cited answer
```

Supabase decides what belongs in the library. Search only shows items that exist there now, so a deleted item disappears from Search at once and from Ask after the next sync.

### What gets indexed

| Collection | Text sent to Cloudflare |
| --- | --- |
| Videos | Title and channel |
| Bookmarks | Page title, saved name, and page description, for the folders shown on the site |
| GitHub stars | Name, description, and the first 4,000 characters of the README |
| Reading list | Title, description, and full article text when the page allows it |
| Tweets | Full text |
| Ebooks | Catalog details and text extracted from PDFs or EPUB chapters. Scanned PDFs use local OCR. PDFs that forbid copying and EPUBs with encrypted chapters use catalog details only. |

Keyword search reads Supabase directly. It covers full READMEs, but only the catalog details of ebooks.

### Search

[`/api/library`](../src/pages/api/library.ts) ranks results in this order:

1. Exact title matches, then titles containing the phrase.
2. Everything else, blending two orders with reciprocal rank fusion. Keyword relevance weighs titles, then descriptions, then body text. The other order is similarity in meaning.

- Cloudflare matches need a score of at least 0.6, because unrelated text scores up to about 0.57.
- Quoted phrases, `-word`, and `OR` use keywords only.
- If Cloudflare takes over 3 seconds, fails, or reaches 30 calls a minute, results are keyword-only. Matches are cached for 10 minutes.
- Parsed article and README text is stored in the `article_search` and `readme_search` columns. Parsing it on every request took over 4 seconds and timed out.

### Ask

[`/api/library/ask`](../src/pages/api/library/ask.ts) sends the question to Cloudflare, which retrieves up to 10 passages and answers with `gpt-oss-120b`. An answer usually takes 3 to 10 seconds.

The model runs with low reasoning effort, because longer reasoning took most of the response time. Low effort alone dropped citations and overran the list limit, so the instructions end with a short list of checks. Keep those checks if you edit the instructions.

- The tone, length, and citation rules are in [library-answer.ts](../src/lib/library-answer.ts). The same file turns cited file names into numbers that jump to the source cards.
- Up to six earlier messages are sent with a follow-up. Changing the collection filter starts a new conversation.
- Answers are treated as untrusted. [markdown.server.ts](../src/lib/markdown.server.ts) removes raw HTML, images, and unsafe links.

### Access

Visitors can search all six collections and use Ask without signing in. The Cloudflare index has no public endpoint, the bucket is private, and enriched text sits in a schema outside the Supabase Data API.

## Adding content

| Type | What to do | When it is searchable |
| --- | --- | --- |
| Videos, stars, tweets | Nothing | Keywords after the daily import, meaning and Ask after the sync |
| Bookmarks | Nothing. A launchd job runs `Bookmarks.app` every morning | Keywords right away, meaning and Ask after the next sync |
| Reading list | Nothing. The Chrome extension syncs once a day, when Chrome starts | Title right away, article text after enrichment, meaning and Ask after the next sync |
| Ebooks | Upload a PDF to `gs://raihankalla-library/ebooks/` | After the next daily run |

### Bookmarks and reading list

Both exist only in Chrome on the Mac, so GitHub cannot import them. The reading list extension lives outside this repository, in `~/Documents/Repositories/Archive/automations/`. The bookmark sync is backed up in this repository.

- **`Bookmarks.app`** is an Automator app in `~/Library/Mobile Documents/com~apple~Automator/Documents/`, and the only copy. A launchd agent, [id.raihankalla.bookmarks-sync.plist](../scripts/os-bookmarks/id.raihankalla.bookmarks-sync.plist), opens it every day at 09:00 and waits for it to finish. A Mac that was asleep then runs it on waking. The app runs [get_chrome_bookmarks.py](../scripts/os-bookmarks/get_chrome_bookmarks.py), which reads Chrome's `AccountBookmarks` file (and `Bookmarks` too when it exists), syncs the folders listed in the script and in [bookmarks.astro](../src/pages/bookmarks.astro) with everything inside them, removes bookmarks no longer in them, triggers a Vercel deploy if anything changed, and starts enrichment for bookmarks and the reading list. It writes its log to `~/Downloads/automator_log.txt`.
- **To change the bookmark sync:** edit the app in Automator, then copy its workflow back over [Bookmarks.wflow](../scripts/os-bookmarks/Bookmarks.wflow). To rebuild the app, open that file in Automator and export it as an application. To move the schedule to another Mac, copy the plist to `~/Library/LaunchAgents/` and run `launchctl bootstrap gui/$(id -u) <path to the plist>`. Add `--dry-run` to the script to see what a run would change without saving it.
- **`chrome_reading_list_extension`** is the "Reading List Sync" Chrome extension. It writes to `reading_list` the first time Chrome starts each day, or on demand from its popup. It calls the `sync_reading_list` database function, which adds, updates, and removes only what changed, so IDs and article text survive. The function needs a private key, kept in the extension's `config.local.js`, which Git ignores. The database stores only the key's hash. An automatic sync is refused if the list is empty or would remove over a quarter of the items (or 25, if larger). A manual sync from the popup allows large removals.

### Ebooks

Name files `Title - Author.pdf` or `Title (Author).pdf`. The import creates the catalog entry from the file name, then from the file's own details. A PDF leaves description, subjects, and year empty; an EPUB takes its title, author, subjects, and description from the publisher's metadata. It never overwrites existing details.

**A new book's title and author appear on the public `/books` page.**

**Genres** are the filter on `/books`. They come from the fixed list in the `ebooks_genres_valid` constraint, not from the publisher's subjects, which only feed search. The import leaves them empty, so file a new book by hand. Set every copy of a work, with the primary genre first:

```sql
UPDATE public.ebooks SET genres = ARRAY['Sci-Fi'] WHERE title = 'Dune';
```

To offer a new genre, follow the comment in [20270102_ebook_genres.sql](../src/database/migrations/20270102_ebook_genres.sql).

| Change | Result |
| --- | --- |
| Rename a PDF | The entry follows it |
| Replace a PDF | The text is indexed again. This is noticed when the size in bytes changes. |
| Delete a PDF | The entry stays and its full text leaves the index |
| Correct a title in the database | The book is indexed again |
| Upload a duplicate or unreadable PDF | It is reported in the log and not added |

To remove a book completely, delete both the PDF and its row in `ebooks`. If only the row goes, the next import adds it back.

## Operations

The site's server functions run in Singapore (`sin1` in [vercel.json](../vercel.json)), next to the database.

The [daily workflow](../.github/workflows/update_curated_db.yml) is scheduled for 01:17 UTC, off the top of the hour where GitHub delays scheduled runs the longest. It imports new items, enriches them, imports ebooks, then syncs. On busy days GitHub still starts it hours late. Each run syncs everything, not just yesterday, so a late or missed day catches up by itself. The scripts can also run locally from the repository root:

```sh
python -m pip install -r scripts/collection-enrichment/requirements.txt

python scripts/collection-enrichment/enrich.py            # fetch due articles, READMEs and pages
python scripts/collection-enrichment/enrich.py --report   # show enrichment coverage
python scripts/collection-enrichment/import_ebooks.py     # catalog new PDFs and EPUBs
python scripts/collection-enrichment/cloudflare_sync.py   # update the index
python scripts/collection-enrichment/cloudflare_sync.py --status
```

All three accept `--dry-run`. For the sync it also needs `tiktoken`. Locally, Cloudflare access can come from `wrangler login`, and reading PDFs needs `gcloud`, Poppler, and Tesseract.

- **Enrichment** refreshes READMEs after 30 days, or sooner if the repository changed, and web pages after 90 days. Temporary failures are retried after a day, and pages without usable text after 14 days.
- **Import** tries YouTube, GitHub and X one at a time. A failing source still lets the others sync, and makes the run fail, so GitHub's notification arrives. It never empties a table, nor removes over a quarter of it (or 25 items, if larger), after an API answered with less than expected. When that is really intended, add `ALLOW_LARGE_REMOVALS=1` to the import step for one run.
- **Sync** can be stopped and run again at any time. A run with nothing to do takes under 2 minutes. A full rebuild takes over an hour because of Cloudflare's request limit. A collection it can't trust, an empty table or a removal it refuses, is skipped with a reason while the rest still sync. The run then fails.
- **A failed run** is tried again after ten minutes, up to three attempts in all ([retry_curated_db.yml](../.github/workflows/retry_curated_db.yml)). Each failure is also a GitHub notification. For a scheduled run it goes to whoever last changed the schedule, if they have Actions notifications on.
- **Safety stops.** The sync refuses to remove over 10% of a collection (or 25 items, if larger) without `--allow-removals`. The ebook import refuses to unlink over a quarter of the books (or 2, if larger) without `--allow-missing`.

### Settings

| Name | GitHub secret | Vercel | Purpose |
| --- | :---: | :---: | --- |
| `SUPABASE_DB_HOST`, `_PORT`, `_NAME`, `_USER`, `_PASSWORD` | Set | Needed | Database |
| `CLOUDFLARE_API_TOKEN` | Missing | Needed | Token with AI Search Edit and Run permissions |
| `CLOUDFLARE_ACCOUNT_ID` | Missing | Needed | Cloudflare account |
| `CLOUDFLARE_AI_SEARCH_INSTANCE` | Not used | Needed | `library-pilot` |
| `GCS_LIBRARY_KEY` | Missing | Not used | Read-only service account key for the ebook bucket |

Without the Cloudflare variables, Search is keyword-only and Ask is hidden.

### Database changes

Apply these in order on a new database. All are already applied to the live one, and [schema.sql](../src/database/schema.sql) includes them.

1. [20261227_collection_enrichment.sql](../src/database/migrations/20261227_collection_enrichment.sql) adds the private enrichment tables.
2. [20261227_library_search_vectors.sql](../src/database/migrations/20261227_library_search_vectors.sql) adds the stored search columns. `/api/library` fails without them.
3. [20261227_reading_list_sync.sql](../src/database/migrations/20261227_reading_list_sync.sql) adds the reading list sync function and removes public writes. The key's hash is inserted separately.
4. [20270102_ebook_cover_url.sql](../src/database/migrations/20270102_ebook_cover_url.sql) adds the book covers.
5. [20270102_ebook_genres.sql](../src/database/migrations/20270102_ebook_genres.sql) adds the shelf genres and their allowed list.
6. [20270102_bookmark_folders.sql](../src/database/migrations/20270102_bookmark_folders.sql) lists the folders published on `/bookmarks`. Apply it again whenever that list changes.

### Costs

Cloudflare includes 5 million indexed tokens and 1,000 semantic searches a month, then charges $0.75 per million tokens and $0.75 per 1,000 searches. Indexing everything except ebooks took an estimated 2.6 million tokens. Full READMEs would have added about 6 million. The model that writes Ask answers is billed separately. [Cloudflare pricing](https://developers.cloudflare.com/ai-search/platform/limits-pricing/)

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Search returns 503 | The server log shows the Postgres error code. `57014` means the query passed its 10-second limit. |
| The server log shows Cloudflare 403 | The API token lacks AI Search Edit and Run on the right account. Editing its permissions keeps the same value. |
| Results ignore meaning | Look for "Semantic matching skipped" in the server log. No message can mean the variables are missing or the call limit was reached. |
| The Ask tab is missing | A Cloudflare variable is missing or malformed. |
| The sync ends with "Not syncing …" | That collection was skipped and the others synced. The line gives the reason: an empty table, or "would be removed" for a tenth of the collection or more. If that is expected, run it with `--allow-removals`. |
| The import fails with "Refusing to delete" | YouTube or GitHub returned less than the database holds. Check the run's log for the API's answer. If the removals are real, add `ALLOW_LARGE_REMOVALS=1` to the import step once. |
| The extension says "Invalid sync key" | `config.local.js` does not match the hash in `collection_enrichment.sync_keys`. |
| A new item is missing from Ask | Run the sync with `--status`. Cloudflare may still be processing it. |
| "word is too long to be indexed" | Harmless. Postgres skips very long strings. |
| `/bookmarks` has not updated for a day | Look at `~/Downloads/automator_log.txt`. If it is old, the app did not run. `launchctl print gui/$(id -u)/id.raihankalla.bookmarks-sync` shows its last exit code. |
| The log ends in "Could not automatically locate a Chrome bookmarks file" | Chrome keeps bookmarks in `AccountBookmarks` inside the profile folder. Check that the Default profile still has it. |
| The enrichment log ends in "No module named 'pycurl'" | The background enrichment the app starts needs `scripts/collection-enrichment/requirements.txt` installed for the app's Python. Until then the daily workflow enriches new bookmarks instead. |

## Code map

| File | Role |
| --- | --- |
| [library.astro](../src/pages/library.astro) | The page and its two modes |
| [LibrarySearch.tsx](../src/components/library/LibrarySearch.tsx), [LibraryAsk.tsx](../src/components/library/LibraryAsk.tsx), [LibraryCard.tsx](../src/components/library/LibraryCard.tsx) | Interface |
| [library.ts](../src/pages/api/library.ts), [ask.ts](../src/pages/api/library/ask.ts) | Endpoints |
| [library-ai.server.ts](../src/lib/library-ai.server.ts) | Cloudflare calls, cache, and call limit |
| [enrich.py](../scripts/collection-enrichment/enrich.py), [fetch.py](../scripts/collection-enrichment/fetch.py) | Enrichment |
| [import_ebooks.py](../scripts/collection-enrichment/import_ebooks.py) | Ebook import |
| [cloudflare_sync.py](../scripts/collection-enrichment/cloudflare_sync.py) | Index sync |
| [get_chrome_bookmarks.py](../scripts/os-bookmarks/get_chrome_bookmarks.py), [Bookmarks.wflow](../scripts/os-bookmarks/Bookmarks.wflow), [id.raihankalla.bookmarks-sync.plist](../scripts/os-bookmarks/id.raihankalla.bookmarks-sync.plist) | Bookmark sync: the script, the Automator workflow that runs it, and its daily schedule |
