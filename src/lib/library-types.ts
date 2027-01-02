export const librarySources = [
  { id: "ebooks", label: "Books", path: "/books" },
  { id: "readings", label: "Reading List", path: "/readings" },
  { id: "videos", label: "YouTube", path: "/videos" },
  { id: "bookmarks", label: "Bookmarks", path: "/bookmarks" },
  { id: "stars", label: "GitHub Stars", path: "/stars" },
  { id: "tweets", label: "Tweets", path: "/tweets" },
] as const;

export type LibrarySource = (typeof librarySources)[number]["id"];
export const defaultLibrarySources: readonly LibrarySource[] = librarySources.map(({ id }) => id).filter(id => id !== "tweets");

/** The collections named in an address, in their usual order. Empty means every collection. */
export function readScope(params: URLSearchParams): LibrarySource[] {
  if (!params.has("only") && !params.has("type")) return [...defaultLibrarySources];
  // Older links narrowed the results with "only".
  const names = params.has("only") ? params.getAll("only") : params.getAll("type");
  const scope = librarySources.map(({ id }) => id).filter((id) => names.includes(id));
  return scope.length === librarySources.length ? [] : scope;
}

/** Where a search belongs once its words are gone: the collection's own page, or the whole library. */
export function scopePath(scope: readonly LibrarySource[]): string {
  return (scope.length === 1 && librarySources.find(({ id }) => id === scope[0])?.path)
    || `/library?${libraryScopeParams(scope)}`;
}

function libraryScopeParams(scope: readonly LibrarySource[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const type of scope.length ? scope : ["all"]) params.append("type", type);
  return params;
}

export function libraryAskPath(scope: readonly LibrarySource[]): string {
  return `/library?mode=ask&${libraryScopeParams(scope)}`;
}

export interface LibraryResult {
  source: LibrarySource;
  id: string;
  title: string;
  description: string | null;
  /** Sanitised HTML of a markdown description, set on Ask sources. */
  descriptionHtml?: string;
  /** Public HTTPS cover for ebook search results. */
  coverUrl?: string | null;
  detail: string | null;
  url: string | null;
}

export interface LibraryResponse {
  results: LibraryResult[];
  hasNext: boolean;
}

export interface Book {
  id: string;
  title: string;
  authors: string[];
  /** Curated shelf genres from the list in the ebooks_genres_valid constraint, primary first. */
  genres: string[];
  coverUrl: string | null;
  year: number | null;
  url: string | null;
}
