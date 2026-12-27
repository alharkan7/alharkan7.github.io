import { getDatabase } from "./collection-db.server";
import { HIDDEN_SUBSTR } from "./tweets-query";

let cached: { total: number; expires: number } | undefined;

/** Everything the library search can return. Undefined if the database is unreachable. */
export async function getLibraryCount() {
  if (cached && cached.expires > Date.now()) return cached.total;
  try {
    const sql = getDatabase();
    const [{ total }] = await sql<{ total: number }[]>`
      SELECT (
        (SELECT count(*) FROM public.liked_videos WHERE title <> 'Private video')
        + (SELECT count(*) FROM public.chrome_bookmarks WHERE type = 'url')
        + (SELECT count(*) FROM public.github_stars WHERE is_public IS DISTINCT FROM FALSE)
        + (SELECT count(*) FROM public.reading_list)
        + (SELECT count(*) FROM public.x_tweets
            WHERE (is_like OR is_bookmark OR is_retweet) AND strpos(lower(text), lower(${HIDDEN_SUBSTR})) = 0)
        + (SELECT count(*) FROM public.ebooks)
      )::int AS total`;
    cached = { total, expires: Date.now() + 10 * 60_000 };
    return total;
  } catch (error) {
    console.error("Library count failed", error instanceof Error ? error.name : "Unknown error");
    return cached?.total;
  }
}
