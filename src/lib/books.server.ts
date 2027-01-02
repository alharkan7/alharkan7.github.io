import { getDatabase, safeLink } from "./collection-db.server";
import type { Book } from "./library-types";

/** One public shelf entry per work, without removing any stored ebook formats. */
export async function getBooks(limit?: number): Promise<Book[]> {
  const sql = getDatabase();
  const bounded = limit === undefined ? sql`` : sql`LIMIT ${limit}`;
  const rows = await sql<Book[]>`
    -- Match complete bibliographic identities only; keep incomplete entries separate.
    -- Pick a copy with metadata, retain subjects from all copies, and sort by latest addition.
    WITH normalized AS (
      SELECT id, title, authors, subjects, cover_url, publication_year, metadata_url, created_at,
             lower(btrim(regexp_replace(title, '[[:space:]]+', ' ', 'g'))) AS title_key,
             ARRAY(
               SELECT DISTINCT lower(btrim(regexp_replace(author, '[[:space:]]+', ' ', 'g')))
               FROM unnest(authors) AS author
               WHERE btrim(regexp_replace(author, '[[:space:]]+', ' ', 'g')) <> ''
               ORDER BY 1
             ) AS author_key
      FROM public.ebooks
    ), keyed AS (
      SELECT *, jsonb_build_array(title_key, author_key, publication_year,
        CASE WHEN title_key IS NULL OR title_key = '' OR cardinality(author_key) = 0
               OR publication_year IS NULL THEN id END) AS work_key
      FROM normalized
    ), ranked AS (
      SELECT *, row_number() OVER (
               PARTITION BY work_key
               ORDER BY (NULLIF(btrim(cover_url), '') IS NOT NULL) DESC,
                        (NULLIF(btrim(metadata_url), '') IS NOT NULL) DESC,
                        created_at DESC NULLS LAST, id
             ) AS copy_rank,
             max(created_at) OVER (PARTITION BY work_key) AS newest_copy
      FROM keyed
    )
    SELECT id::text, title, authors,
           ARRAY(
             SELECT DISTINCT btrim(subject)
             FROM keyed AS copies CROSS JOIN LATERAL unnest(copies.subjects) AS subject
             WHERE copies.work_key = ranked.work_key AND btrim(subject) <> ''
             ORDER BY 1
           ) AS subjects,
           cover_url AS "coverUrl", publication_year AS year, metadata_url AS url
    FROM ranked
    WHERE copy_rank = 1
    ORDER BY newest_copy DESC NULLS LAST, title, id
    ${bounded}
  `;
  return rows.map((book) => {
    const coverUrl = safeLink(book.coverUrl);
    return {
      ...book,
      url: safeLink(book.url),
      coverUrl: coverUrl?.startsWith("https://") ? coverUrl : null,
      subjects: [...new Set(book.subjects.map((subject) => subject?.trim()).filter(Boolean))],
    };
  });
}
