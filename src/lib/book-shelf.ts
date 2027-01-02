import type { Book } from "./library-types";

export const bookPageSize = 12;

export function bookAppearance(id: string) {
  // Stable across hydration, reloads and changes to the order of the collection.
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  }
  return { shade: (hash >>> 0) % 4, pattern: (hash >>> 8) % 4 };
}

export function shelfLocation(books: readonly Book[], search: string) {
  const params = new URLSearchParams(search);
  const subjects = [...new Set(books.flatMap((book) => book.subjects))].sort((a, b) => a.localeCompare(b));
  const requestedSubject = params.get("subject") ?? "";
  const subject = subjects.includes(requestedSubject) ? requestedSubject : "";
  const matches = subject ? books.filter((book) => book.subjects.includes(subject)) : books;
  const pages = Math.max(1, Math.ceil(matches.length / bookPageSize));
  const requestedPage = Number(params.get("page"));
  const page = Math.min(pages, Math.max(1, Math.floor(requestedPage) || 1));
  return { subject, subjects, matches, pages, page, visible: matches.slice((page - 1) * bookPageSize, page * bookPageSize) };
}

/** Only warm the next filtered page, excluding URLs already on the current shelf. */
export function nextShelfCoverUrls(matches: readonly Book[], page: number) {
  const current = new Set(matches.slice((page - 1) * bookPageSize, page * bookPageSize).map(book => book.coverUrl));
  return [...new Set(matches.slice(page * bookPageSize, (page + 1) * bookPageSize)
    .flatMap(book => book.coverUrl && !current.has(book.coverUrl) ? [book.coverUrl] : []))];
}

export function shelfHref(search: string, page: number, subject: string) {
  const params = new URLSearchParams(search);
  if (page > 1) params.set("page", String(page));
  else params.delete("page");
  if (subject) params.set("subject", subject);
  else params.delete("subject");
  return params.size ? `?${params}` : "";
}

export function adjacentBook(matches: readonly Book[], selectedId: string, direction: -1 | 1) {
  const index = matches.findIndex((book) => book.id === selectedId);
  if (index < 0) return;
  const next = index + direction;
  if (next < 0 || next >= matches.length) return;
  return { id: matches[next].id, page: Math.floor(next / bookPageSize) + 1 };
}

/** The compact homepage shelf continues into the full collection after its last book. */
export function shelfStep(matches: readonly Book[], selectedId: string, direction: -1 | 1, preview: boolean) {
  const next = adjacentBook(matches, selectedId, direction);
  if (next) return { kind: "book" as const, ...next };
  if (preview && direction === 1 && matches.at(-1)?.id === selectedId) {
    return { kind: "collection" as const };
  }
}

export const previewContinuation = `/books${shelfHref("", 2, "")}`;

/** Pointer travel is in book units. Limit momentum to a few additional books. */
export function shelfReleasePosition(position: number, velocity: number, last: number, preview: boolean, reduced: boolean) {
  const momentum = reduced ? 0 : Math.max(-5, Math.min(5, velocity * 200));
  return Math.max(0, Math.min(last + (preview ? 1 : 0), Math.round(position + momentum)));
}

/** Keep motion continuous and show each intermediate book face, even on fast flicks. */
export function advanceShelfPosition(from: number, to: number, elapsed: number, coasting: boolean) {
  const distance = to - from;
  if (Math.abs(distance) < .015) return to;
  const limit = Math.max(.015, Math.min(32, elapsed) * .014); // up to 14 books/second
  const eased = coasting ? Math.max(.018, Math.abs(distance) * Math.min(1, elapsed / 100)) : Math.abs(distance);
  const next = from + Math.sign(distance) * Math.min(Math.abs(distance), limit, eased);
  // Visit the exact face-out position before beginning the next turn.
  const boundary = distance > 0 ? Math.floor(from) + 1 : Math.ceil(from) - 1;
  if (distance > 0 ? next > boundary : next < boundary) return boundary;
  return next;
}

export function shelfTurn(index: number, position: number) {
  return 90 * Math.min(1, Math.abs(index - position));
}

/** Normalize wheel axes and delta modes into the same book units as pointer travel.
 * Horizontal trackpad gestures use their natural axis; vertical wheel movement
 * over the shelf is mapped to the same direction. */
export function shelfWheelDelta(deltaX: number, deltaY: number, deltaMode: number, pixelsPerBook: number, viewport: number) {
  const delta = Math.abs(deltaX) >= Math.abs(deltaY) ? deltaX : deltaY;
  if (deltaMode === 1) return delta === 0 ? 0 : Math.sign(delta) * Math.max(1, Math.abs(delta) / 3);
  return delta * (deltaMode === 2 ? viewport : 1) / pixelsPerBook;
}
