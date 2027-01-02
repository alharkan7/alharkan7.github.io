import assert from "node:assert/strict";
import { test } from "node:test";
import { adjacentBook, bookAppearance, shelfHref, shelfLocation, shelfStep } from "../src/lib/book-shelf.ts";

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
