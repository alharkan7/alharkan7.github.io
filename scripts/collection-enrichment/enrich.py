"""Refresh private Supabase content after the collection importers have committed."""

import argparse
import json
import os
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path

import psycopg2
from dotenv import load_dotenv
from psycopg2 import sql
from psycopg2.extras import RealDictCursor, execute_values

from fetch import FetchError, Result, page, readme, request_url

SOURCES = ("reading_list", "github_stars", "chrome_bookmarks")
PAGE_FIELDS = ("page_title", "page_description", "resolved_url")
FIELDS = {
    "reading_list": PAGE_FIELDS + ("article_text",),
    "chrome_bookmarks": PAGE_FIELDS,
    "github_stars": ("readme_text", "readme_etag", "repository_public"),
}
RETRY_DAYS = {"failed": 1, "fallback": 14, "ineligible": 7}
BATCH_SIZE = 24
WEB_BATCH_SIZE = 48


def connection():
    return psycopg2.connect(
        host=os.environ["SUPABASE_DB_HOST"],
        dbname=os.getenv("SUPABASE_DB_NAME", "postgres"),
        user=os.getenv("SUPABASE_DB_USER", "postgres"),
        password=os.environ["SUPABASE_DB_PASSWORD"],
        port=os.getenv("SUPABASE_DB_PORT", "5432"),
        sslmode=os.getenv("SUPABASE_DB_SSLMODE", "require"),
        connect_timeout=10,
        application_name="collection-enrichment",
        keepalives_idle=30,
        keepalives_interval=10,
        keepalives_count=3,
    )


def private_table(source, suffix=""):
    return sql.Identifier("collection_enrichment", source + suffix)


def candidates(db, source, limit, force):
    with db.cursor(cursor_factory=RealDictCursor) as cursor:
        cursor.execute(sql.SQL("""
            SELECT s.*, {etag} AS readme_etag
            FROM {sources} s
            LEFT JOIN {target} e USING (item_id, source_key)
            WHERE %s OR e.next_attempt_at IS NULL OR e.next_attempt_at <= now()
                OR s.source_revision IS DISTINCT FROM e.source_revision
            ORDER BY e.last_attempt_at NULLS FIRST, s.item_id
            LIMIT %s
        """).format(
            etag=sql.SQL("e.readme_etag" if source == "github_stars" else "NULL"),
            sources=private_table(source, "_sources"), target=private_table(source),
        ), (force, limit))
        return cursor.fetchall()


def url_key(url):
    try:
        return request_url(url)
    except FetchError:
        return url


def reading_metadata(db):
    with db.cursor() as cursor:
        cursor.execute("""
            SELECT s.source_url, e.page_title, e.page_description, e.resolved_url, e.last_success_at, e.reason
            FROM collection_enrichment.reading_list_sources s
            JOIN collection_enrichment.reading_list e USING (item_id, source_key)
            WHERE e.status <> 'failed' AND e.last_success_at IS NOT NULL
                AND (e.reason IS NULL OR e.reason IN (
                    'no_main_text', 'extraction_error', 'unsupported_content_type', 'invalid_html'
                ))
                AND e.next_attempt_at > now() AND e.resolved_url IS NOT NULL
        """)
        return {
            url_key(url): (Result("fallback", reason, page_title=title, page_description=description,
                                  resolved_url=resolved_url), fetched_at)
            for url, title, description, resolved_url, fetched_at, reason in cursor
        }


def page_batch(db, selected, force):
    groups = defaultdict(list)
    for source in ("reading_list", "chrome_bookmarks"):
        for row in selected.get(source, []):
            groups[url_key(row["source_url"])].append((source, row))
    cache = {} if force or not selected.get("chrome_bookmarks") else reading_metadata(db)

    def fetch(group):
        url, items = group
        wants_article = any(source == "reading_list" for source, _ in items)
        if not wants_article and url in cache:
            result, fetched_at = cache[url]
        else:
            result = page(url, wants_article)
            fetched_at = datetime.now(timezone.utc) if result.fetched else None
        results = []
        for source, row in items:
            outcome = result
            if source == "chrome_bookmarks" and result.resolved_url and fetched_at:
                complete = bool(result.page_title and result.page_description)
                outcome = replace(result, status="enriched" if complete else "fallback",
                                  reason=None if complete else (
                                      result.reason if result.reason in {"unsupported_content_type", "invalid_html"}
                                      else "missing_metadata"
                                  ))
            results.append((source, row, outcome, fetched_at))
        return results

    # Keep only a bounded window of extracted articles in memory.
    work = list(groups.items())
    with ThreadPoolExecutor(max_workers=16) as pool:
        for start in range(0, len(work), WEB_BATCH_SIZE):
            futures = [pool.submit(fetch, group)
                       for group in work[start:start + WEB_BATCH_SIZE]]
            yield [item for future in as_completed(futures) for item in future.result()]


def star_batches(rows, token):
    def fetch(row):
        result = readme(row["item_id"], token, row["readme_etag"])
        return "github_stars", row, result, datetime.now(timezone.utc) if result.fetched else None

    with ThreadPoolExecutor(max_workers=4) as pool:
        for start in range(0, len(rows), BATCH_SIZE):
            batch = list(pool.map(fetch, rows[start:start + BATCH_SIZE]))
            yield batch
            if any(result.reason in {"github_authentication", "github_rate_limited"}
                   for _, _, result, _ in batch):
                raise RuntimeError("GitHub authentication or rate limit stopped star enrichment")


def persist(db, source, batch):
    fields = FIELDS[source]
    field_sql = sql.SQL(", ").join(map(sql.Identifier, fields))
    assignments = []
    for field in fields:
        column = sql.Identifier(field)
        if field == "repository_public":
            assignments.append(sql.SQL("{0} = coalesce(EXCLUDED.{0}, previous.{0})").format(column))
        else:
            assignments.append(sql.SQL("""
                {0} = CASE WHEN EXCLUDED.status = 'failed' OR EXCLUDED.reason = 'not_modified'
                           THEN previous.{0} ELSE EXCLUDED.{0} END
            """).format(column))
    values = [
        (row["item_id"], row["source_key"], row["source_revision"], result.status, result.reason,
         fetched_at, RETRY_DAYS.get(result.status, 30 if source == "github_stars" else 90),
         *(getattr(result, field) for field in fields))
        for row, result, fetched_at in batch
    ]
    with db, db.cursor() as cursor:
        # Prevent changes to source identity or bookmark ancestry between the check and the upsert.
        cursor.execute(sql.SQL("LOCK TABLE {} IN SHARE MODE").format(sql.Identifier("public", source)))
        execute_values(cursor, sql.SQL("""
            WITH incoming(item_id, source_key, source_revision, status, reason, fetched_at, retry_days, {fields})
            AS (VALUES %s)
            INSERT INTO {target} AS previous
                (item_id, source_key, source_revision, status, reason, last_attempt_at,
                 last_success_at, next_attempt_at, {fields})
            SELECT s.item_id, s.source_key, s.source_revision, i.status, i.reason,
                   now(), i.fetched_at, now() + make_interval(days => i.retry_days), {values}
            FROM incoming i JOIN {sources} s
              ON s.item_id = i.item_id AND s.source_key = i.source_key
              AND s.source_revision IS NOT DISTINCT FROM i.source_revision
            ON CONFLICT (item_id) DO UPDATE SET
                source_key = EXCLUDED.source_key, source_revision = EXCLUDED.source_revision,
                status = EXCLUDED.status, reason = nullif(EXCLUDED.reason, 'not_modified'),
                last_attempt_at = EXCLUDED.last_attempt_at,
                last_success_at = coalesce(EXCLUDED.last_success_at, previous.last_success_at),
                next_attempt_at = EXCLUDED.next_attempt_at, {assignments}
        """).format(
            fields=field_sql, target=private_table(source), sources=private_table(source, "_sources"),
            values=sql.SQL(", ").join(sql.SQL("i.{}").format(sql.Identifier(f)) for f in fields),
            assignments=sql.SQL(", ").join(assignments),
        ).as_string(cursor),
            values, template="(%s,%s,%s,%s,%s,%s::timestamptz,%s" +
            "".join(",%s::boolean" if field == "repository_public" else ",%s" for field in fields) + ")")


def prune(db, source):
    with db, db.cursor() as cursor:
        cursor.execute(sql.SQL("""
            DELETE FROM {target} e WHERE NOT EXISTS (
                SELECT 1 FROM {sources} s WHERE s.item_id = e.item_id AND s.source_key = e.source_key
            )
        """).format(target=private_table(source), sources=private_table(source, "_sources")))


def report(db, sources):
    with db.cursor() as cursor:
        for source in sources:
            cursor.execute(sql.SQL("""
                SELECT coalesce(e.status, 'pending'), e.reason, count(*)
                FROM {sources} s LEFT JOIN {target} e USING (item_id, source_key)
                GROUP BY 1, 2 ORDER BY 3 DESC, 1, 2
            """).format(target=private_table(source), sources=private_table(source, "_sources")))
            status = Counter()
            reasons = {}
            for name, reason, count in cursor:
                status[name] += count
                if reason and name != "enriched":
                    reasons[f"{name}/{reason}"] = count
            print(json.dumps({
                "collection": source,
                "eligible": sum(status.values()) - status["ineligible"],
                **{name: status[name] for name in ("enriched", "fallback", "failed", "pending", "ineligible")},
                "reasons": reasons,
            }), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", choices=SOURCES, action="append", help="Repeat to select multiple sources.")
    parser.add_argument("--limit", type=int, help="Maximum number of due items per selected source.")
    parser.add_argument("--dry-run", action="store_true", help="Fetch and report without writing.")
    parser.add_argument("--force", action="store_true", help="Recheck even when items are not due.")
    parser.add_argument("--report", action="store_true", help="Report current coverage without fetching.")
    args = parser.parse_args()
    if args.limit is not None and args.limit <= 0:
        parser.error("--limit must be positive")
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    sources = tuple(source for source in SOURCES if not args.source or source in args.source)
    token = os.getenv("GH_TOKEN") or os.getenv("GITHUB_TOKEN")
    if not args.report and "github_stars" in sources and not token:
        parser.error("Set GH_TOKEN or GITHUB_TOKEN to enrich GitHub stars.")

    db = connection()
    db.autocommit = True
    try:
        if args.report:
            report(db, sources)
            return
        if args.dry_run:
            db.set_session(readonly=True)
        else:
            with db.cursor() as cursor:
                for source in sources:
                    key = SOURCES.index(source) + 1
                    cursor.execute("SELECT pg_try_advisory_lock(984216, %s)", (key,))
                    if not cursor.fetchone()[0]:
                        print(f"Waiting for the active {source} enrichment pass.", flush=True)
                        cursor.execute("SELECT pg_advisory_lock(984216, %s)", (key,))
            for source in sources:
                prune(db, source)
        selected = {source: candidates(db, source, args.limit, args.force) for source in sources}
        print(json.dumps({"dry_run": args.dry_run, "selected": {k: len(v) for k, v in selected.items()}}), flush=True)
        totals = Counter()
        batches = page_batch(db, selected, args.force)
        for phase in (batches, star_batches(selected.get("github_stars", []), token)):
            for batch in phase:
                grouped = defaultdict(list)
                for source, row, result, fetched_at in batch:
                    grouped[source].append((row, result, fetched_at))
                    totals[(source, result.status, result.reason)] += 1
                if not args.dry_run:
                    for source, items in grouped.items():
                        persist(db, source, items)
        for (source, status, reason), count in sorted(totals.items(), key=lambda entry: str(entry[0])):
            print(json.dumps({"collection": source, "attempt": status, "reason": reason, "count": count}), flush=True)
        report(db, sources)
    finally:
        db.close()


if __name__ == "__main__":
    main()
