"""Catalog PDFs and EPUBs in the private ebook bucket. Run cloudflare_sync.py afterwards to index them."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from dotenv import load_dotenv
from psycopg2 import InterfaceError, OperationalError
from psycopg2.extras import RealDictCursor

from cloudflare_sync import DEFAULT_GCLOUD_CONFIGURATION, ROOT, SearchInstance, connect, gcloud, process
from ebook_formats import EBOOK_FORMATS, epub_metadata

BUCKET, PREFIX = "raihankalla-library", "ebooks/"
MAX_BYTES = 300 * 1024 * 1024
NOT_NAMES = re.compile(r"\b(edition|vol|volume|part|book|guide|the|of|and|for|unknown|admin\w*|user|author|scan\w*|copy)\b", re.I)


def is_name(value):
    words = value.split()
    return (2 <= len(words) <= 5 and not NOT_NAMES.search(value) and not re.search(r"[\d_@/\\:]", value)
            and words[0][0].isupper() and words[-1][0].isupper())


def split_authors(value):
    names = [name.strip() for name in re.split(r"\s*(?:,|;|&|\band\b)\s*", value or "") if name.strip()]
    return names if names and all(is_name(name) for name in names) else []


def describe(file_name, info):
    """Name files "Title - Author.pdf" or "Title (Author).pdf". Embedded PDF details fill the gaps."""
    stem = " ".join(Path(file_name).stem.replace("_", " ").split())
    if info.get("title"):
        return info["title"], None, info.get("authors") or []
    title, authors = stem, []
    for pattern in (r"^(.+?)\s*\(([^()]+)\)$", r"^(.+?)\s*[-–—]\s+([^-–—]+)$"):
        match = re.match(pattern, stem)
        if match and split_authors(match[2]):
            title, authors = match[1], split_authors(match[2])
            break
    embedded = " ".join(info.get("Title", "").split())
    # Names such as 9780132350884.pdf say little, so prefer the embedded title there.
    if " " not in title and len(embedded.split()) > 1 and not re.search(r"microsoft word|untitled|\.\w{3,4}$", embedded, re.I):
        title = embedded
    title, _, subtitle = (part.strip() for part in re.sub(r"\s*[;:]\s+", "\0", title, count=1).partition("\0"))
    return title, subtitle or None, authors or split_authors(info.get("Author"))


def list_objects(configuration):
    listed = json.loads(gcloud(["storage", "objects", "list", f"gs://{BUCKET}/{PREFIX}**",
                                "--format=json(name,size)"], configuration, 60))
    files = {item["name"]: int(item["size"]) for item in listed if not item["name"].endswith("/")}
    for name in files:
        if Path(name).suffix.lower()[1:] not in EBOOK_FORMATS:
            print(f"Skipped {name}: only PDF and EPUB files are supported")
    return {name: size for name, size in files.items() if Path(name).suffix.lower()[1:] in EBOOK_FORMATS}


def inspect(name, size, configuration):
    if size > MAX_BYTES:
        raise RuntimeError("The ebook is larger than 300 MB")
    with TemporaryDirectory(prefix="library-ebook-") as raw:
        suffix = Path(name).suffix.lower()
        path = Path(raw) / f"book{suffix}"
        gcloud(["storage", "cp", f"gs://{BUCKET}/{name}", str(path)], configuration, 300)
        with path.open("rb") as file:
            checksum = hashlib.file_digest(file, "sha256").hexdigest()
        if suffix == ".epub":
            return checksum, path.stat().st_size, None, epub_metadata(path)
        output = process(["pdfinfo", str(path)], 30, text=True, errors="replace")
        info = {key.strip(): value.strip() for key, _, value in (line.partition(":") for line in output.splitlines())}
        return checksum, path.stat().st_size, int(info["Pages"]), info


class Importer:
    def __init__(self, db, index, configuration, dry_run):
        self.db, self.index, self.configuration, self.dry_run = db, index, configuration, dry_run

    def write(self, statement, values, stale_id=None):
        if self.dry_run:
            return
        # Drop outdated passages first. If the catalog write then fails, the next run repeats both.
        if stale_id:
            for item in self.index.find(f"ebooks--{stale_id}.md"):
                self.index.remove(item["id"])
        try:
            with self.db, self.db.cursor() as cursor:
                cursor.execute(statement, values)
        except (InterfaceError, OperationalError):
            # Downloading a large book can leave the database connection idle long enough to close.
            self.db.close()
            self.db = connect()
            with self.db, self.db.cursor() as cursor:
                cursor.execute(statement, values)

    def run(self, allow_missing):
        objects = list_objects(self.configuration)
        if not objects:
            raise SystemExit("The bucket listed no ebooks. Nothing was changed.")
        with self.db, self.db.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute("""SELECT id::text, title, file_sha256, file_size_bytes, storage_bucket, storage_object_key
                              FROM public.ebooks""")
            rows = cursor.fetchall()
        by_key = {row["storage_object_key"]: row for row in rows if row["storage_bucket"] == BUCKET}
        by_checksum = {row["file_sha256"]: row for row in rows if row["file_sha256"]}
        failures = 0

        for name, size in sorted(objects.items()):
            row = by_key.get(name)
            if row and row["file_size_bytes"] == size:
                continue
            try:
                checksum, size, pages, info = inspect(name, size, self.configuration)
                file_name = name.rsplit("/", 1)[-1]
                file_format = Path(file_name).suffix.lower()[1:]
                same = by_checksum.get(checksum)
                if same and same is not row:
                    if same["storage_object_key"] in objects:
                        print(f"Skipped {file_name}: same file as “{same['title']}”")
                        continue
                    if row:
                        raise RuntimeError("The file now matches a different catalog entry")
                    # An unlinked book was indexed without its text, so index it again. A renamed one is unchanged.
                    self.write("""UPDATE public.ebooks SET storage_bucket = %s, storage_object_key = %s, file_name = %s
                                  WHERE id = %s""", (BUCKET, name, file_name, same["id"]),
                               None if same["storage_object_key"] else same["id"])
                    print(f"Linked {file_name} to “{same['title']}”")
                    same["storage_object_key"] = name
                elif row:
                    self.write("""UPDATE public.ebooks SET file_sha256 = %s, file_size_bytes = %s, file_page_count = %s
                                  WHERE id = %s""", (checksum, size, pages, row["id"]), row["id"])
                    print(f"Updated the file for “{row['title']}”")
                    by_checksum[checksum] = row
                else:
                    title, subtitle, authors = describe(file_name, info)
                    authors = info.get("authors") or authors
                    self.write("""INSERT INTO public.ebooks (title, subtitle, authors, file_name, file_format,
                                      file_size_bytes, file_page_count, file_sha256, storage_bucket, storage_object_key,
                                      subjects, description, publisher, language)
                                  VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                                  ON CONFLICT DO NOTHING""",
                               (title, subtitle, authors, file_name, file_format, size, pages, checksum, BUCKET, name,
                                info.get("subjects", []), info.get("description"), info.get("publisher"), info.get("language")))
                    print(f"Added “{title}” by {', '.join(authors) or 'unknown author'}")
                    by_checksum[checksum] = {"title": title, "storage_object_key": name}
            except Exception as error:
                failures += 1
                print(f"Could not import {name}: {type(error).__name__}")

        missing = [row for row in by_key.values() if row["storage_object_key"] not in objects]
        if len(missing) > max(2, len(by_key) // 4) and not allow_missing:
            names = ", ".join(f"“{row['title']}”" for row in sorted(missing, key=lambda row: row["title"])[:5])
            raise SystemExit(f"{len(missing)} cataloged files are missing from the bucket, starting with {names}. "
                             "Check it, then use --allow-missing.")
        for row in missing:
            self.write("UPDATE public.ebooks SET storage_bucket = NULL, storage_object_key = NULL WHERE id = %s",
                       (row["id"],), row["id"])
            print(f"File removed for “{row['title']}”. Its catalog entry stays.")
        print(f"Checked {len(objects)} ebooks.")
        if failures:
            raise SystemExit(f"{failures} files could not be imported.")


def main():
    load_dotenv(ROOT / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gcloud-configuration", default=DEFAULT_GCLOUD_CONFIGURATION)
    parser.add_argument("--allow-missing", action="store_true", help="permit unlinking many missing files")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    index = SearchInstance(os.environ["CLOUDFLARE_ACCOUNT_ID"], os.getenv("CLOUDFLARE_AI_SEARCH_INSTANCE") or "library-pilot")
    importer = Importer(connect(), index, args.gcloud_configuration, args.dry_run)
    try:
        importer.run(args.allow_missing)
    finally:
        importer.db.close()


if __name__ == "__main__":
    main()
