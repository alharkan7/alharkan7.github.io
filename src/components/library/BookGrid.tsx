import { useRef, useState } from "react";
import LibraryCard from "./LibraryCard";
import type { Book } from "../../lib/library-types";

// Divides evenly into rows of two and three.
const pageSize = 12;

export default function BookGrid({ books }: { books: Book[] }) {
  const [page, setPage] = useState(1);
  const [subject, setSubject] = useState("");
  const toolbar = useRef<HTMLDivElement>(null);
  const subjects = [...new Set(books.flatMap((book) => book.subjects))].sort((a, b) => a.localeCompare(b));
  const matches = subject ? books.filter((book) => book.subjects.includes(subject)) : books;
  const pages = Math.ceil(matches.length / pageSize);
  const visible = matches.slice((page - 1) * pageSize, page * pageSize);

  function turnTo(next: number) {
    setPage(next);
    toolbar.current?.scrollIntoView();
  }

  return (
    <>
      <div className="ui-filters" ref={toolbar}>
        {subjects.length > 0 && (
          <select className="ui-select" aria-label="Subject" value={subject} onChange={(event) => {
            setSubject(event.target.value);
            setPage(1);
          }}>
            <option value="">All subjects</option>
            {subjects.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
        <span className="books-count library-filter-end" role="status">{matches.length} {matches.length === 1 ? "book" : "books"}</span>
      </div>
      {visible.length ? <ul className="library-grid">
        {visible.map((book) => <LibraryCard key={book.id} coverUrl={book.coverUrl} item={{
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
