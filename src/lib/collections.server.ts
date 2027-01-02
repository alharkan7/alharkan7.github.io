// One page of a public collection at a time. These tables are readable by anonymous visitors.
import { getDatabase } from "./collection-db.server";
import type { LibrarySource } from "./library-types";

export interface Paged<T> {
  rows: T[];
  total: number;
  page: number;
  pages: number;
}

export const readParam = (url: URL, name: string) => (url.searchParams.get(name) ?? "").trim().slice(0, 160);

/** Collection pages once had their own search. Old links to one now open the library search, set to that collection. */
export function movedSearch(url: URL, source: LibrarySource) {
  const query = readParam(url, "search") || readParam(url, "q");
  return query && `/library?${new URLSearchParams({ q: query, type: source })}`;
}

function paging(total: number, requested: string, size: number) {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(requested)) || 1));
  return { total, page, pages, offset: (page - 1) * size };
}

export const formatDay = (date: Date | null | undefined) =>
  date ? date.toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" }) : "Unknown";

export interface Video {
  title: string;
  url: string | null;
  thumbnail_url: string | null;
}

export async function getVideos(filters: { year: string; channel: string; page: string; limit: number }) {
  const sql = getDatabase();
  const { year, channel } = filters;
  const visible = sql`title IS NOT NULL AND title <> 'Private video'`;
  const inYear = year ? sql`to_char(published_at AT TIME ZONE 'UTC', 'YYYY') = ${year}` : sql`TRUE`;
  const inChannel = channel ? sql`video_owner_channel_id = ${channel}` : sql`TRUE`;
  const where = sql`${visible} AND ${inYear} AND ${inChannel}`;

  const [[{ total }], years, channels, [{ latest }]] = await Promise.all([
    sql<{ total: number }[]>`SELECT count(*)::int AS total FROM public.liked_videos WHERE ${where}`,
    // Each dropdown lists what the other one still allows.
    sql<{ year: string }[]>`
      SELECT DISTINCT to_char(published_at AT TIME ZONE 'UTC', 'YYYY') AS year FROM public.liked_videos
      WHERE ${visible} AND ${inChannel} AND published_at IS NOT NULL ORDER BY year DESC`,
    sql<{ id: string; title: string }[]>`
      SELECT video_owner_channel_id AS id, coalesce(max(video_owner_channel_title), 'Unknown Channel') AS title
      FROM public.liked_videos WHERE ${visible} AND video_owner_channel_id IS NOT NULL AND (${inYear} OR ${inChannel} AND ${channel} <> '')
      GROUP BY 1 ORDER BY lower(coalesce(max(video_owner_channel_title), 'Unknown Channel'))`,
    sql<{ latest: Date | null }[]>`SELECT max(created_at) AS latest FROM public.liked_videos`,
  ]);
  const { offset, ...paged } = paging(total, filters.page, filters.limit);
  const rows = await sql<Video[]>`
    SELECT title, url, thumbnail_url FROM public.liked_videos WHERE ${where}
    ORDER BY published_at DESC NULLS LAST, id DESC LIMIT ${filters.limit} OFFSET ${offset}`;
  return { ...paged, rows: [...rows], years: years.map((row) => row.year), channels: [...channels], latest };
}

export interface Repo {
  id: string;
  full_name: string | null;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number | null;
  forks_count: number | null;
  star_list_names: string[] | null;
}

export async function getStars(filters: { category: string; page: string }) {
  const sql = getDatabase();
  const { category } = filters;
  const visible = sql`is_public IS DISTINCT FROM FALSE`;
  const where = sql`${visible}
    AND ${category ? sql`${category} = ANY(star_list_names)` : sql`TRUE`}`;

  const [[{ total }], categories, [{ latest }]] = await Promise.all([
    sql<{ total: number }[]>`SELECT count(*)::int AS total FROM public.github_stars WHERE ${where}`,
    sql<{ name: string }[]>`
      SELECT DISTINCT name FROM public.github_stars, unnest(star_list_names) AS name
      WHERE ${visible} AND name <> '' ORDER BY name`,
    sql<{ latest: Date | null }[]>`SELECT max(pushed_at) AS latest FROM public.github_stars WHERE ${visible}`,
  ]);
  const { offset, ...paged } = paging(total, filters.page, 30);
  const rows = await sql<Repo[]>`
    SELECT repo_id::text AS id, full_name, html_url, description, language, stargazers_count, forks_count, star_list_names
    FROM public.github_stars WHERE ${where}
    ORDER BY starred_at DESC NULLS LAST, repo_id DESC LIMIT 30 OFFSET ${offset}`;
  return { ...paged, rows: [...rows], categories: categories.map((row) => row.name), latest };
}

export interface Reading {
  url: string;
  title: string | null;
  added: Date | null;
}

export async function getReadings(filters: { page: string; limit: number }) {
  const sql = getDatabase();
  const [[{ total }], [{ latest }]] = await Promise.all([
    sql<{ total: number }[]>`SELECT count(*)::int AS total FROM public.reading_list`,
    sql<{ latest: Date | null }[]>`SELECT max(created_at) AS latest FROM public.reading_list`,
  ]);
  const { offset, ...paged } = paging(total, filters.page, filters.limit);
  // Chrome stores the time an article was saved in milliseconds.
  const rows = await sql<Reading[]>`
    SELECT url, title, to_timestamp(creation_time / 1000.0) AS added FROM public.reading_list
    ORDER BY creation_time DESC NULLS LAST, id DESC LIMIT ${filters.limit} OFFSET ${offset}`;
  return { ...paged, rows: [...rows], latest };
}

export interface Folder {
  id: number;
  name: string;
  parent: number | null;
  /** Bookmarks in this folder and the folders inside it. */
  count: number;
}

export interface Bookmark {
  name: string | null;
  url: string | null;
  /** Chrome time: microseconds since 1601. */
  date_added: string | null;
}

export async function getBookmarks(filters: { folder: string; page: string }, shownFolders: string[]) {
  const sql = getDatabase();
  // Only the listed top-level folders are published, under the bookmarks bar and "other bookmarks", with everything inside them.
  const tree = await sql<{ id: number; name: string; parent: number | null; own: number }[]>`
    WITH RECURSIVE folders AS (
      SELECT f.id, f.name, NULL::int AS parent FROM public.chrome_bookmarks f
      JOIN public.chrome_bookmarks root ON root.id = f.parent_id
      WHERE root.parent_id IS NULL AND root.source IN ('bookmark_bar', 'other')
        AND f.type = 'folder' AND f.name = ANY(${shownFolders}::text[])
      UNION ALL
      SELECT c.id, c.name, p.id FROM public.chrome_bookmarks c JOIN folders p ON c.parent_id = p.id
      WHERE c.type = 'folder'
    )
    SELECT f.id, f.name, f.parent, count(b.id)::int AS own FROM folders f
    LEFT JOIN public.chrome_bookmarks b ON b.parent_id = f.id AND b.type = 'url'
    GROUP BY f.id, f.name, f.parent`;

  const within = (id: number): number[] => [id, ...tree.filter((f) => f.parent === id).flatMap((f) => within(f.id))];
  const folders: Folder[] = tree.map(({ own: _own, ...folder }) => ({
    ...folder,
    count: within(folder.id).reduce((sum, id) => sum + (tree.find((f) => f.id === id)?.own ?? 0), 0),
  }));
  const current = folders.find((folder) => String(folder.id) === filters.folder);

  // Lists only the folder's own bookmarks, not those in the folders inside it.
  const ids = current ? [current.id] : [];
  const where = sql`type = 'url' AND parent_id = ANY(${ids}::int[])`;
  const [[{ total }], [{ latest }]] = await Promise.all([
    sql<{ total: number }[]>`SELECT count(*)::int AS total FROM public.chrome_bookmarks WHERE ${where}`,
    sql<{ latest: Date | null }[]>`SELECT max(created_at) AS latest FROM public.chrome_bookmarks`,
  ]);
  const { offset, ...paged } = paging(total, filters.page, 30);
  const rows = await sql<Bookmark[]>`
    SELECT name, url, date_added::text FROM public.chrome_bookmarks WHERE ${where}
    ORDER BY date_added DESC NULLS LAST, id DESC LIMIT 30 OFFSET ${offset}`;

  // Listed folders keep the order of the list. The folders inside them are not on it, so they follow in name order.
  const order = (folder: Folder) => {
    const index = shownFolders.indexOf(folder.name);
    return index < 0 ? shownFolders.length : index;
  };
  const trail: Folder[] = [];
  for (let folder = current; folder; folder = folders.find((f) => f.id === folder!.parent)) trail.unshift(folder);
  return {
    ...paged,
    rows: [...rows],
    trail,
    folders: folders.filter((f) => f.parent === (current?.id ?? null))
      .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)),
    latest,
  };
}
