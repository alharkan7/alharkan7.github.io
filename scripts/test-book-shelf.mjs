import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultLibrarySources, librarySources, readScope, scopePath, libraryAskPath } from "../src/lib/library-types.ts";
import { adjacentBook, advanceShelfPosition, bookAppearance, nextShelfCoverUrls, previewContinuation, readBookSort, shelfHref, shelfLocation, shelfReleasePosition, shelfStep, shelfTurn, shelfWheelDelta } from "../src/lib/book-shelf.ts";

const books = Array.from({ length: 26 }, (_, i) => ({
  id: String(i + 1), title: `Book ${i + 1}`, authors: [], subjects: i % 2 ? ["Media"] : ["AI & society"],
  coverUrl: null, year: null, url: null,
}));

test("pagination is URL-backed and clamps out-of-range requests", () => {
  assert.deepEqual(shelfLocation(books, "?page=2").visible.map(b => b.id), books.slice(12, 24).map(b => b.id));
  assert.equal(shelfLocation(books, "?page=999").page, 3);
  assert.equal(shelfLocation(books, "?page=-2").page, 1);
  assert.equal(shelfLocation(books, "?page=oops").page, 1);
  assert.equal(shelfLocation([], "?page=3").page, 1);
  assert.equal(shelfHref("?page=2&other=keep", 1, ""), "?other=keep");
});

test("subject and page round-trip through the URL", () => {
  const search = shelfHref("", 2, "AI & society");
  const state = shelfLocation(books, search);
  assert.equal(state.subject, "AI & society");
  assert.equal(state.pages, 2);
  assert.equal(state.visible[0].id, "25");
  assert.equal(shelfLocation(books, "?subject=unknown").subject, "");
});

test("swipes cross each page boundary in both directions without wrapping", () => {
  assert.deepEqual(adjacentBook(books, "12", 1), { id: "13", page: 2 });
  assert.deepEqual(adjacentBook(books, "13", -1), { id: "12", page: 1 });
  assert.deepEqual(adjacentBook(books, "24", 1), { id: "25", page: 3 });
  assert.deepEqual(adjacentBook(books, "25", -1), { id: "24", page: 2 });
  assert.equal(adjacentBook(books, "1", -1), undefined);
  assert.equal(adjacentBook(books, "26", 1), undefined);
  const filtered = shelfLocation(books, "?subject=Media").matches;
  assert.deepEqual(adjacentBook(filtered, "24", 1), { id: "26", page: 2 });
});

test("generated designs are stable and use the four library shades and patterns", () => {
  const appearances = books.map(book => bookAppearance(book.id));
  assert.deepEqual(appearances, books.map(book => bookAppearance(book.id)));
  assert.equal(new Set(appearances.map(a => a.shade)).size, 4);
  assert.equal(new Set(appearances.map(a => a.pattern)).size, 4);
  assert.ok(appearances.every(a => a.shade >= 0 && a.shade < 4 && a.pattern >= 0 && a.pattern < 4));
});

test("only an extra forward step past the preview's last book opens the full collection", () => {
  const preview = books.slice(0, 12);
  assert.deepEqual(shelfStep(preview, "11", 1, true), { kind: "book", id: "12", page: 1 });
  assert.deepEqual(shelfStep(preview, "12", 1, true), { kind: "collection" });
  assert.deepEqual(shelfStep(preview, "12", -1, true), { kind: "book", id: "11", page: 1 });
  assert.equal(shelfStep(preview, "1", -1, true), undefined);
  assert.equal(shelfStep(preview, "12", 1, false), undefined);
  assert.equal(shelfStep(preview, "invalid", 1, true), undefined);
});

test("the homepage preview continues at the bookshelf on page two", () => {
  assert.equal(previewContinuation, "/books?page=2#bookshelf");
});

test("finger position drives the turn continuously", () => {
  assert.equal(shelfTurn(0, 0), 0);
  assert.equal(shelfTurn(0, .5), 45);
  assert.equal(shelfTurn(1, .5), 45);
  assert.equal(shelfTurn(1, 1), 0);
  assert.equal(shelfTurn(2, .5), 90);
});

test("slow drags settle nearby while fast flicks coast several books", () => {
  assert.equal(shelfReleasePosition(1.1, 0, 11, false, false), 1);
  assert.equal(shelfReleasePosition(1.1, .02, 11, false, false), 5);
  assert.equal(shelfReleasePosition(1.1, .02, 11, false, true), 1);
  assert.equal(shelfReleasePosition(11.7, .02, 11, true, false), 12);
  assert.equal(shelfReleasePosition(11.7, .02, 11, false, false), 11);
  assert.equal(shelfReleasePosition(.2, -.02, 11, false, false), 0);
});

test("rapid motion visits every intermediate face-out position in either direction", () => {
  for (const [from, to] of [[0, 5], [5, 0]]) {
    const integers = [];
    let current = from;
    for (let i = 0; i < 400 && current !== to; i++) {
      current = advanceShelfPosition(current, to, 16, true);
      if (Number.isInteger(current)) integers.push(current);
    }
    assert.deepEqual(integers, from < to ? [1, 2, 3, 4, 5] : [4, 3, 2, 1, 0]);
  }
});

test("desktop wheel gestures normalize horizontal and vertical input and the browser delta modes", () => {
  assert.equal(shelfWheelDelta(55, 5, 0, 110, 800), .5);
  assert.equal(shelfWheelDelta(-55, 5, 0, 110, 800), -.5);
  assert.equal(shelfWheelDelta(0, 110, 0, 110, 800), 1);
  assert.equal(shelfWheelDelta(20, -110, 0, 110, 800), -1);
  assert.equal(shelfWheelDelta(0, 3, 1, 110, 800), 1);
  assert.equal(shelfWheelDelta(0, -1, 1, 110, 800), -1);
  assert.equal(shelfWheelDelta(0, 1, 2, 100, 800), 8);
  assert.equal(shelfWheelDelta(0, 0, 1, 110, 800), 0);
});

test("next-page cover prefetch respects pagination, filters, and duplicate URLs", () => {
  const covered = books.map((book, i) => ({ ...book, coverUrl: `https://example.com/${i + 1}.jpg` }));
  covered[12].coverUrl = covered[0].coverUrl; // already on the current page
  covered[13].coverUrl = null;
  covered[15].coverUrl = covered[14].coverUrl;
  assert.deepEqual(nextShelfCoverUrls(covered, 1), covered.slice(14, 24).filter((_, i) => i !== 1).map(b => b.coverUrl));
  assert.deepEqual(nextShelfCoverUrls(covered, 2), covered.slice(24).map(b => b.coverUrl));
  assert.deepEqual(nextShelfCoverUrls(covered, 3), []);
  assert.deepEqual(nextShelfCoverUrls([], 1), []);
  const filtered = shelfLocation(covered, "?subject=Media").matches;
  assert.deepEqual(nextShelfCoverUrls(filtered, 1), [covered[25].coverUrl]);
});

test("title, original year and first listed author sort in both directions", () => {
  const catalog = [
    { ...books[0], title: "Zulu", authors: ["Alice", "Zed"], year: 1965 },
    { ...books[1], title: "alpha", authors: ["Zed"], year: 1991 },
    { ...books[2], title: "Beta", authors: ["Maya"], year: 1900 },
    { ...books[3], title: "Unknown", authors: [], year: null },
  ];
  const order = sort => shelfLocation(catalog, `?sort=${sort}`).matches.map(b => b.id);
  assert.deepEqual(order("title-asc"), ["2", "3", "4", "1"]);
  assert.deepEqual(order("title-desc"), ["1", "4", "3", "2"]);
  assert.deepEqual(order("year-asc"), ["3", "1", "2", "4"]);
  assert.deepEqual(order("year-desc"), ["2", "1", "3", "4"]);
  assert.deepEqual(order("author-asc"), ["1", "3", "2", "4"]);
  assert.deepEqual(order("author-desc"), ["2", "3", "1", "4"]);
  assert.deepEqual(catalog.map(b => b.id), ["1", "2", "3", "4"]);
  assert.deepEqual(order("unknown"), ["1", "2", "3", "4"]);
});

test("sort order is URL-backed, applies before pagination and respects the subject", () => {
  const url = shelfHref("?page=3&other=keep", 1, "AI & society", "title-desc");
  const state = shelfLocation(books, url);
  assert.equal(state.sort, "title-desc");
  assert.equal(state.subject, "AI & society");
  assert.equal(state.page, 1);
  assert.deepEqual(state.visible.map(b => b.id), ["25", "23", "21", "19", "17", "15", "13", "11", "9", "7", "5", "3"]);
  const second = shelfHref(url, 2, state.subject);
  assert.deepEqual(shelfLocation(books, second).visible.map(b => b.id), ["1"]);
  assert.deepEqual(adjacentBook(state.matches, "3", 1), { id: "1", page: 2 });
  assert.equal(shelfHref(second, 1, "", ""), "?other=keep");
  assert.equal(readBookSort("invalid"), "");
  assert.equal(shelfHref("?sort=invalid&other=keep", 1, ""), "?other=keep");
});

test("library defaults to all collections except tweets and honors explicit scopes", () => {
  const expected = ["ebooks", "readings", "videos", "bookmarks", "stars"];
  assert.deepEqual(defaultLibrarySources, expected);
  assert.deepEqual(readScope(new URLSearchParams()), expected);
  assert.deepEqual(readScope(new URLSearchParams("q=books")), expected);
  assert.deepEqual(readScope(new URLSearchParams("type=tweets")), ["tweets"]);
  assert.deepEqual(readScope(new URLSearchParams("only=ebooks")), ["ebooks"]);
  assert.deepEqual(readScope(new URLSearchParams("type=all")), []);
  assert.deepEqual(readScope(new URLSearchParams(librarySources.map(({ id }) => ["type", id]))), []);
  assert.deepEqual(readScope(new URL(scopePath(expected), "https://example.com").searchParams), expected);
  assert.deepEqual(readScope(new URL(libraryAskPath(expected), "https://example.com").searchParams), expected);
});
