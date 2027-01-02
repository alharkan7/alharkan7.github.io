import { getDatabase, safeLink } from "./collection-db.server";
import type { Book } from "./library-types";

/** Select only the public shelf metadata; the landing page can request a bounded preview. */
export async function getBooks(limit?: number): Promise<Book[]> {
  const sql = getDatabase();
  const bounded = limit === undefined ? sql`` : sql`LIMIT ${limit}`;
  const rows = await sql<Book[]>`
    SELECT id::text, title, authors, subjects, cover_url AS "coverUrl",
           publication_year AS year, metadata_url AS url
    FROM public.ebooks
    ORDER BY created_at DESC, title, id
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
