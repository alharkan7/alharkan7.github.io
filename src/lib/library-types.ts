export const librarySources = [
  { id: "videos", label: "YouTube", path: "/videos" },
  { id: "bookmarks", label: "Bookmarks", path: "/bookmarks" },
  { id: "stars", label: "GitHub Stars", path: "/stars" },
  { id: "readings", label: "Reading List", path: "/readings" },
  { id: "tweets", label: "Tweets", path: "/tweets" },
  { id: "ebooks", label: "Books", path: "/books" },
] as const;

export type LibrarySource = (typeof librarySources)[number]["id"];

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
  canBrowseEbooks: boolean;
}

export interface Book {
  id: string;
  title: string;
  authors: string[];
  subjects: string[];
  year: number | null;
  url: string | null;
}
