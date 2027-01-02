"""Sync the curated library to a private Cloudflare AI Search instance. Safe to stop and run again."""

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from math import ceil
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Lock
from time import monotonic, sleep
from urllib.parse import urlencode, urlsplit

from dotenv import load_dotenv
import psycopg2
from psycopg2.extras import RealDictCursor
import requests

from ebook_formats import EBOOK_FORMATS, epub_text


ROOT = Path(__file__).resolve().parents[2]
# The instance's chunk size, and its 10% overlap.
CHUNK_TOKENS, CHUNK_OVERLAP = 1024, 102
# Cloudflare blocks a user for five minutes after 1,200 requests in five minutes. Leave room for the site.
REQUEST_INTERVAL = 0.3
# Set to an empty string to use the active gcloud account, as the daily workflow does.
DEFAULT_GCLOUD_CONFIGURATION = os.getenv("LIBRARY_GCLOUD_CONFIGURATION", "hobby-ebooks")
HIDDEN_TWEET = "unable to view this Post because this account owner limits who can view their Posts"
QUERIES = {
    "videos": """
        SELECT id::text, title, url, video_owner_channel_title AS detail
        FROM public.liked_videos WHERE title <> 'Private video' AND url ~ '^https?://'
        ORDER BY published_at DESC NULLS LAST, id DESC
    """,
    "bookmarks": """
        SELECT b.id::text, coalesce(nullif(e.page_title, ''), nullif(b.name, ''), b.url) AS title, b.url,
               b.name AS detail, e.page_description AS body
        FROM collection_enrichment.chrome_bookmarks_sources s
        JOIN public.chrome_bookmarks b ON b.id = s.item_id
        LEFT JOIN collection_enrichment.chrome_bookmarks e ON e.item_id = s.item_id AND e.source_key = s.source_key
        WHERE b.url ~ '^https?://'
        ORDER BY b.created_at DESC NULLS LAST, b.id DESC
    """,
    "stars": """
        SELECT s.repo_id::text AS id, s.full_name AS title, s.html_url AS url,
               s.description AS detail, c.content_text AS body
        FROM public.github_stars s
        LEFT JOIN collection_enrichment.github_star_content c ON c.repo_id = s.repo_id
        WHERE s.is_public IS DISTINCT FROM FALSE AND s.html_url LIKE 'https://github.com/%'
        ORDER BY s.starred_at DESC NULLS LAST, s.repo_id DESC
    """,
    "readings": """
        SELECT r.id::text, coalesce(nullif(e.page_title, ''), nullif(r.title, ''), r.url) AS title, r.url,
               e.page_description AS detail, e.article_text AS body
        FROM public.reading_list r
        LEFT JOIN collection_enrichment.reading_list e ON e.item_id = r.id AND e.source_key = r.url
        WHERE r.url ~ '^https?://'
        ORDER BY r.created_at DESC NULLS LAST, r.id DESC
    """,
    "tweets": """
        SELECT id, left(text, 115) AS title, 'https://x.com/twitter/status/' || id AS url,
               text AS body
        FROM public.x_tweets
        WHERE (is_like OR is_bookmark OR is_retweet) AND nullif(btrim(text), '') IS NOT NULL
          AND strpos(lower(text), lower(%s)) = 0
        ORDER BY id_num DESC
    """,
}


def connect(**options):
    settings = {key: os.environ[f"SUPABASE_DB_{name}"] for key, name in {
        "host": "HOST", "dbname": "NAME", "user": "USER", "password": "PASSWORD", "port": "PORT",
    }.items()}
    return psycopg2.connect(**settings, sslmode=os.getenv("SUPABASE_DB_SSLMODE", "require"),
                            connect_timeout=10, **options)


def load_catalog():
    connection = connect(options="-c default_transaction_read_only=on -c statement_timeout=60000")
    try:
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            catalog = {}
            for source, query in QUERIES.items():
                cursor.execute(query, (HIDDEN_TWEET,) if source == "tweets" else None)
                catalog[source] = cursor.fetchall()
            cursor.execute("""
                SELECT id::text, title, subtitle, authors, description, subjects, publisher, publication_year,
                       file_sha256, file_format, storage_bucket, storage_object_key
                FROM public.ebooks ORDER BY id
            """)
            catalog["ebooks"] = cursor.fetchall()
            return catalog
    finally:
        connection.close()


def catalog_problem(source, rows):
    """Why a collection can't be trusted, or None. Such a collection is left alone while the others sync."""
    if not rows:
        return "its table has no eligible items"
    if source == "ebooks" and any(row["storage_object_key"] and (not row["file_sha256"] or row["file_format"] not in EBOOK_FORMATS)
                                  for row in rows):
        return "an ebook has a file in storage but no verified checksum, or an unsupported format"


def process(command, timeout, **options):
    return subprocess.run(command, check=True, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, timeout=timeout, **options).stdout


def gcloud(arguments, configuration, timeout):
    options = [f"--configuration={configuration}"] if configuration else []
    return process(["gcloud", *arguments, *options], timeout, text=True)


def ebook_text(row, configuration):
    if not row["storage_object_key"]:
        return "", "metadata only (no file)"
    with TemporaryDirectory(prefix="library-ebook-") as raw:
        workspace = Path(raw)
        book = workspace / f"book.{row['file_format']}"
        uri = f"gs://{row['storage_bucket']}/{row['storage_object_key']}"
        gcloud(["storage", "cp", uri, str(book)], configuration, 300)
        with book.open("rb") as file:
            checksum = hashlib.file_digest(file, "sha256").hexdigest()
        if checksum != row["file_sha256"]:
            raise RuntimeError("A stored ebook does not match its catalog checksum")
        if row["file_format"] == "epub":
            return epub_text(book)
        info = process(["pdfinfo", str(book)], 20, text=True)
        if re.search(r"^Encrypted:\s+yes.*copy:no", info, flags=re.M):
            return "", "metadata only (PDF copy restriction)"
        raw_text = process(["pdftotext", str(book), "-"], 60, text=True, errors="replace")
        pages = raw_text.split("\f")
        if len(raw_text.strip()) < 500:
            process(["pdftoppm", "-r", "145", "-gray", "-png", str(book), str(workspace / "page")], 300)
            images = sorted(workspace.glob("page-*.png"), key=lambda path: int(path.stem.split("-")[-1]))
            if not images:
                raise RuntimeError("No pages available for OCR")
            with ThreadPoolExecutor(max_workers=6) as executor:
                pages = list(executor.map(
                    lambda image: process(["tesseract", str(image), "stdout", "-l", "eng"], 120,
                                          text=True, errors="replace",
                                          env={**os.environ, "OMP_THREAD_LIMIT": "1"}),
                    images,
                ))
            extraction = "OCR"
        else:
            extraction = "PDF text"
        body = "\n\n".join(f"## PDF page {index}\n\n{content.strip()}"
                           for index, content in enumerate(pages, 1) if content.strip())
        if len(body) < 500:
            raise RuntimeError("No usable text found for an unrestricted PDF")
        return body, extraction


class SearchInstance:
    def __init__(self, account, instance):
        if not re.fullmatch(r"[0-9a-f]{32}", account) or not re.fullmatch(r"[a-z0-9_]+(?:-[a-z0-9_]+)*", instance):
            raise ValueError("Invalid account or instance identifier")
        self.url = (f"https://api.cloudflare.com/client/v4/accounts/{account}/ai-search/"
                    f"namespaces/default/instances/{instance}")
        self.lock = Lock()
        self.next_request = 0.0
        self.refresh_token()

    def refresh_token(self):
        self.token = (os.getenv("CLOUDFLARE_API_TOKEN")
                      or json.loads(process(["wrangler", "auth", "token", "--json"], 30, text=True))["token"])

    def request(self, method, route="", **kwargs):
        for attempt in range(6):
            with self.lock:
                start = max(monotonic(), self.next_request)
                self.next_request = start + REQUEST_INTERVAL
                token = self.token
            sleep(max(0, start - monotonic()))
            last = attempt == 5
            try:
                response = requests.request(method, self.url + route, timeout=(10, 65),
                                            headers={"Authorization": f"Bearer {token}"}, **kwargs)
            except (requests.ConnectionError, requests.Timeout):
                if last:
                    raise
                sleep(2 ** attempt)
                continue
            if last:
                break
            if response.status_code == 401:
                # A wrangler login token can expire during a long run.
                with self.lock:
                    if self.token == token:
                        self.refresh_token()
            elif response.status_code == 429:
                pause = response.headers.get("retry-after", "")
                with self.lock:
                    self.next_request = max(self.next_request, monotonic() + (int(pause) if pause.isdigit() else 60))
            elif response.status_code in {500, 502, 503, 504}:
                sleep(2 ** attempt)
            else:
                break
        response.raise_for_status()
        payload = response.json()
        if payload.get("success") is False:
            raise RuntimeError(f"Cloudflare rejected {method} {route}")
        return payload

    def ensure_private(self):
        instance = self.request("GET")["result"]
        if instance.get("public_endpoint_id") or instance.get("search_for_agents"):
            raise RuntimeError("Use a private instance for the library")

    def items(self):
        def load(page):
            payload = self.request("GET", "/items", params={"page": page, "per_page": 50})
            result = payload["result"]
            info = payload.get("result_info") or {}
            if isinstance(result, dict):
                info = result.get("result_info") or info
                result = result["items"]
            return result, info

        first, info = load(1)
        total = info["total_count"]
        with ThreadPoolExecutor(max_workers=6) as executor:
            batches = [first, *(batch for batch, _ in executor.map(load, range(2, ceil(total / 50) + 1)))]
        entries = {item["key"]: item for batch in batches for item in batch}
        # Pages can shift while Cloudflare is still indexing. A missed item would only be uploaded again.
        if len(entries) < total * 0.98:
            raise RuntimeError(f"Listed only {len(entries):,} of {total:,} indexed items. Try again shortly.")
        return entries

    def find(self, key):
        result = self.request("GET", "/items", params={"key": key})["result"]
        return result["items"] if isinstance(result, dict) else result

    def upload(self, key, text, metadata):
        return self.request("POST", "/items",
                            files={"file": (key, text.encode(), "text/markdown")},
                            data={"metadata": json.dumps(metadata)})["result"]

    def remove(self, item_id):
        self.request("DELETE", f"/items/{item_id}")


def document(source, row, configuration, readme_characters):
    title = " ".join(row["title"].split())[:255]
    if source == "ebooks":
        url = "https://www.raihankalla.id/library?" + urlencode({"type": "ebooks", "q": title})
        body, extraction = ebook_text(row, configuration)
        detail = "\n".join(str(value) for value in (
            row["subtitle"], ", ".join(row["authors"]), row["publisher"], row["publication_year"],
            ", ".join(row["subjects"]), row["description"],
        ) if value)
    else:
        url, detail, body = row["url"], row.get("detail"), row.get("body")
        if source == "stars" and body:
            body = body[:readme_characters]
        extraction = "stored text" if body else "metadata"
    parsed = urlsplit(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
        raise RuntimeError("A source has an unsafe citation URL")
    text = "\n\n".join(str(value).replace("\x00", "") for value in ((body,) if source == "tweets" else (f"# {title}", detail, body)) if value)
    if len(text.encode()) > 10 * 1024 * 1024:
        raise RuntimeError("Item exceeds the Markdown upload limit")
    return text, {"collection": source, "title": title, "source_url": url}, extraction


def revision_of(text, metadata):
    content = json.dumps([text, metadata], sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(content.encode()).hexdigest()[:16]


def report(problems, rejected):
    """Say which collections and items were left out and why. Returns how many that is."""
    for source, reason in problems.items():
        print(f"Not syncing {source}: {reason}", file=sys.stderr)
    for source, items in rejected.items():
        print(f"Not syncing {len(items)} item{'s' if len(items) != 1 else ''} in {source}. "
              f"The first, {items[0][0]}: {items[0][1]}", file=sys.stderr)
    return len(problems) + sum(len(items) for items in rejected.values())


def plan(catalog, existing, readme_characters, rejected):
    """Compare the catalog with the index. Items Cloudflare is still processing are left for the next run.
    An item that can't be written is skipped and reported in `rejected`, so one bad row can't stop its collection."""
    uploads, removals = {}, {}
    for source, rows in catalog.items():
        keys = {f"{source}--{row['id']}.md": row for row in rows}
        indexed = {key: item for key, item in existing.items() if key.startswith(f"{source}--")}
        removals[source] = [item for key, item in indexed.items() if key not in keys]
        uploads[source] = []
        for key, row in keys.items():
            item = indexed.get(key)
            if item and item["status"] in {"queued", "running"}:
                continue
            finished = item and item["status"] == "completed"
            if source == "ebooks":
                # Reading ebook files is slow. import_ebooks.py removes the entry when a file changes, so look for
                # missing entries and corrected titles.
                title = " ".join(row["title"].split())[:255]
                if not finished or (item.get("metadata") or {}).get("title") != title:
                    uploads[source].append((key, row, None))
                continue
            try:
                text, metadata, _ = document(source, row, None, readme_characters)
            except Exception as error:
                rejected.setdefault(source, []).append((key, f"{type(error).__name__}: {error}"))
                continue
            revision = revision_of(text, metadata)
            if not finished or (item.get("metadata") or {}).get("revision") != revision:
                uploads[source].append((key, text, {**metadata, "revision": revision}))
    return uploads, removals


def count_tokens(uploads):
    """Estimate billed tokens. Cloudflare counts cl100k_base tokens on final chunks, so overlap is billed twice."""
    import tiktoken

    encoding = tiktoken.get_encoding("cl100k_base")
    total = 0
    for source, items in uploads.items():
        if source == "ebooks":
            continue
        tokens = 0
        for encoded in encoding.encode_ordinary_batch([text for _, text, _ in items]):
            pieces = max(1, ceil((len(encoded) - CHUNK_OVERLAP) / (CHUNK_TOKENS - CHUNK_OVERLAP)))
            tokens += len(encoded) + (pieces - 1) * CHUNK_OVERLAP
        total += tokens
        print(f"{source}: {tokens:,} tokens")
    print(f"Total: {total:,} tokens, not counting ebooks")


def main():
    load_dotenv(ROOT / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--account", default=os.getenv("CLOUDFLARE_ACCOUNT_ID"), required=not os.getenv("CLOUDFLARE_ACCOUNT_ID"))
    parser.add_argument("--instance", default=os.getenv("CLOUDFLARE_AI_SEARCH_INSTANCE") or "library-pilot")
    parser.add_argument("--source", action="append", choices=[*QUERIES, "ebooks"])
    parser.add_argument("--limit", type=int, help="upload at most this many items per collection")
    parser.add_argument("--readme-characters", type=int, default=4000, help="index only the start of each README")
    parser.add_argument("--gcloud-configuration", default=DEFAULT_GCLOUD_CONFIGURATION)
    parser.add_argument("--allow-removals", action="store_true", help="permit an unusually large number of removals")
    parser.add_argument("--dry-run", action="store_true", help="show pending changes and token counts (needs tiktoken)")
    parser.add_argument("--status", action="store_true")
    args = parser.parse_args()

    index = SearchInstance(args.account, args.instance)
    index.ensure_private()
    existing = index.items()
    if args.status:
        print("Status:", dict(Counter(item["status"] for item in existing.values())))
        print("Collections:", dict(Counter((item.get("metadata") or {}).get("collection") for item in existing.values())))
        for item in existing.values():
            if item["status"] in {"error", "skipped"}:
                print(item["key"], item["status"], item.get("error"))
        return

    catalog = load_catalog()
    # A collection that can't be trusted is skipped. The others still sync, and the run still fails.
    problems = {source: reason for source in args.source or catalog
                if (reason := catalog_problem(source, catalog[source]))}
    selected = {source: catalog[source] for source in args.source or catalog if source not in problems}
    rejected = {}
    uploads, removals = plan(selected, existing, args.readme_characters, rejected)
    if args.limit is not None:
        uploads = {source: items[:args.limit] for source, items in uploads.items()}
    for source in selected:
        print(f"{source}: {len(uploads[source]):,} to upload, {len(removals[source]):,} to remove", flush=True)
        # A broken import should not be able to empty the index. Its uploads are still right, so only its removals wait.
        if len(removals[source]) > max(25, len(selected[source]) // 10) and not args.allow_removals:
            problems[source] = (f"{len(removals[source]):,} items would be removed, a tenth of the collection or more. "
                                "Check the source table, then use --allow-removals.")
            removals[source] = []
    if args.dry_run:
        report(problems, rejected)
        count_tokens(uploads)
        return

    failures = []

    def upload(source, key, content, metadata):
        if source == "ebooks":
            content, metadata, _ = document(source, content, args.gcloud_configuration, args.readme_characters)
        index.upload(key, content, metadata)

    def attempt(action, key, *values):
        try:
            action(*values)
        except Exception as error:
            failures.append(key)
            print(f"{key}: failed, {type(error).__name__}", flush=True)
            if len(failures) > 50:
                raise RuntimeError("Too many failures. Run the sync again to resume.") from error

    for source in selected:
        for item in removals[source]:
            attempt(index.remove, item["key"], item["id"])
        items = uploads[source]
        with ThreadPoolExecutor(max_workers=3 if source == "ebooks" else 6) as executor:
            batch_size = 25 if source == "ebooks" else 200
            for start in range(0, len(items), batch_size):
                batch = items[start:start + batch_size]
                list(executor.map(lambda item: attempt(upload, item[0], source, *item), batch))
                print(f"{source}: {start + len(batch):,} of {len(items):,}", flush=True)
    skipped = report(problems, rejected)
    if failures or skipped:
        raise SystemExit(f"{len(failures)} items failed and {skipped} collections or items were skipped. "
                         "Fix what the lines above describe, then run the sync again to resume.")
    print("Sync submitted. Use --status to check indexing.", flush=True)


if __name__ == "__main__":
    main()
