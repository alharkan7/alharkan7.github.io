import { useRef, useState } from "react";
import LibraryCard from "./LibraryCard";
import type { Book } from "../../lib/library-types";

// Divides evenly into rows of two and three.
const pageSize = 12;

export default function BookGrid({ books }: { books: Book[] }) {
  const [page, setPage] = useState(1);
  const toolbar = useRef<HTMLDivElement>(null);
  const pages = Math.ceil(books.length / pageSize);
  const visible = books.slice((page - 1) * pageSize, page * pageSize);

  function turnTo(next: number) {
    setPage(next);
    toolbar.current?.scrollIntoView();
  }

  return (
    <>
      <div className="ui-filters" ref={toolbar}>
        <span className="books-count">{books.length} Books</span>
      </div>
      {visible.length ? <ul className="library-grid">
        {visible.map((book) => <LibraryCard key={book.id} item={{
          source: "ebooks", id: book.id, title: book.title, description: null, url: book.url,
          detail: [book.authors.join(", "), book.year].filter(Boolean).join(" · "),
        }} />)}
      </ul> : <p className="ui-note">No books yet.</p>}
      {pages > 1 && <nav className="ui-pages" aria-label="Book pages">
        <button type="button" disabled={page === 1} onClick={() => turnTo(page - 1)}>Prev</button>
        <span>Page {page} of {pages}</span>
        <button type="button" disabled={page === pages} onClick={() => turnTo(page + 1)}>Next</button>
      </nav>}
    </>
  );
}
