import { Search } from "lucide-react";
import { useRef, useState } from "react";
import LibraryCard from "./LibraryCard";
import type { Book } from "../../lib/library-types";

// Divides evenly into rows of two and three.
const pageSize = 12;

export default function BookGrid({ books }: { books: Book[] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const toolbar = useRef<HTMLDivElement>(null);
  const needle = query.trim().toLowerCase();
  const matches = books.filter((book) =>
    [book.title, ...book.authors, ...book.subjects].join(" ").toLowerCase().includes(needle));
  const pages = Math.ceil(matches.length / pageSize);
  const visible = matches.slice((page - 1) * pageSize, page * pageSize);

  function turnTo(next: number) {
    setPage(next);
    toolbar.current?.scrollIntoView();
  }

  return (
    <>
      <div className="books-toolbar" ref={toolbar}>
        <label className="books-search">
          <Search size={16} aria-hidden="true" />
          <input type="search" aria-label="Search books" placeholder="Search books…"
            value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
        </label>
        <span className="books-count" role="status">
          {needle ? `${matches.length} of ${books.length}` : books.length} Books
        </span>
      </div>
      {visible.length ? <ul className="library-grid">
        {visible.map((book) => <LibraryCard key={book.id} item={{
          source: "ebooks", id: book.id, title: book.title, description: null, url: book.url,
          detail: [book.authors.join(", "), book.year].filter(Boolean).join(" · "),
        }} />)}
      </ul> : <p className="books-state">{books.length ? "No books match your search." : "No books yet."}</p>}
      {pages > 1 && <nav className="books-pagination" aria-label="Book pages">
        <button type="button" disabled={page === 1} onClick={() => turnTo(page - 1)}>Prev</button>
        <span>Page {page} of {pages}</span>
        <button type="button" disabled={page === pages} onClick={() => turnTo(page + 1)}>Next</button>
      </nav>}
    </>
  );
}
