import { getDatabase } from "./collection-db.server";
import { bookWorkCtes } from "./books.server";
import type { LibrarySource } from "./library-types";
import { HIDDEN_SUBSTR } from "./tweets-query";

type LibraryCounts = Record<LibrarySource, number> & { total: number };

let cached: { counts: LibraryCounts; expires: number } | undefined;

/** Count the whole library or one collection. Use the last known count if the database is unreachable. */
export async function getLibraryCount(collection?: LibrarySource) {
  const key = collection ?? "total";
  if (cached && cached.expires > Date.now()) return cached.counts[key];
  try {
    const sql = getDatabase();
    const [collections] = await sql<Record<LibrarySource, number>[]>`
      WITH ${bookWorkCtes()}
      SELECT
        (SELECT count(*)::int FROM book_ranked WHERE copy_rank = 1) AS ebooks,
        (SELECT count(*)::int FROM public.reading_list) AS readings,
        (SELECT count(*)::int FROM public.liked_videos WHERE title <> 'Private video') AS videos,
        (SELECT count(*)::int FROM collection_enrichment.chrome_bookmarks_sources) AS bookmarks,
        (SELECT count(*)::int FROM public.github_stars WHERE is_public IS DISTINCT FROM FALSE) AS stars,
        (SELECT count(*)::int FROM public.x_tweets
            WHERE (is_like OR is_bookmark OR is_retweet) AND strpos(lower(text), lower(${HIDDEN_SUBSTR})) = 0) AS tweets`;
    const total = Object.values(collections).reduce((sum, count) => sum + count, 0);
    const counts = { ...collections, total };
    cached = { counts, expires: Date.now() + 10 * 60_000 };
    return counts[key];
  } catch (error) {
    console.error("Library count failed", error instanceof Error ? error.name : "Unknown error");
    return cached?.counts[key];
  }
}
