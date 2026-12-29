export const librarySources = [
  { id: "videos", label: "YouTube", path: "/videos" },
  { id: "bookmarks", label: "Bookmarks", path: "/bookmarks" },
  { id: "stars", label: "GitHub Stars", path: "/stars" },
  { id: "readings", label: "Reading List", path: "/readings" },
  { id: "tweets", label: "Tweets", path: "/tweets" },
  { id: "ebooks", label: "Books", path: "/books" },
] as const;

export type LibrarySource = (typeof librarySources)[number]["id"];

/** The collections named in an address, in their usual order. Empty means every collection. */
export function readScope(params: URLSearchParams): LibrarySource[] {
  // Older links narrowed the results with "only".
  const names = params.has("only") ? params.getAll("only") : params.getAll("type");
  const scope = librarySources.map(({ id }) => id).filter((id) => names.includes(id));
  return scope.length === librarySources.length ? [] : scope;
}

/** Where a search belongs once its words are gone: the collection's own page, or the whole library. */
export function scopePath(scope: readonly LibrarySource[]): string {
  return (scope.length === 1 && librarySources.find(({ id }) => id === scope[0])?.path) || "/library";
}

export interface LibraryResult {
  source: LibrarySource;
  id: string;
  title: string;
  description: string | null;
  /** Sanitised HTML of a markdown description, set on Ask sources. */
  descriptionHtml?: string;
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
  year: number | null;
  url: string | null;
}
