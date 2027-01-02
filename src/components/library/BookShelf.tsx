import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Book } from "../../lib/library-types";

const pageSize = 12;

function samplingUrl(coverUrl: string) {
  const url = new URL(coverUrl);
  const bucket = "/raihankalla-library-covers/";
  if (url.hostname !== "storage.googleapis.com" || !url.pathname.startsWith(bucket)) return coverUrl;

  // The public object URL serves the cover, while the JSON download endpoint supports canvas CORS.
  const object = url.pathname.slice(bucket.length).replaceAll("/", "%2F");
  return `https://storage.googleapis.com/download/storage/v1/b/raihankalla-library-covers/o/${object}?alt=media`;
}

function spineColors(image: HTMLImageElement): CSSProperties | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 40;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.drawImage(image, 0, 0, 40, 40);
  const { data } = context.getImageData(0, 0, 40, 40);
  const colors = new Map<number, { count: number; red: number; green: number; blue: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const [red, green, blue] = [data[i], data[i + 1], data[i + 2]];
    const key = (red >> 5) * 64 + (green >> 5) * 8 + (blue >> 5);
    const color = colors.get(key) ?? { count: 0, red: 0, green: 0, blue: 0 };
    color.count++;
    color.red += red;
    color.green += green;
    color.blue += blue;
    colors.set(key, color);
  }
  const dominant = [...colors.values()].sort((a, b) => b.count - a.count)[0];
  if (!dominant) return;

  const rgb = [dominant.red, dominant.green, dominant.blue].map((sum) => Math.round(sum / dominant.count));
  const [r, g, b] = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return {
    "--book-color": `rgb(${rgb.join(" ")})`,
    "--book-ink": luminance > 0.179 ? "black" : "white",
  } as CSSProperties;
}

function FaceOutCover({ url, title }: { url: string | null; title: string }) {
  const [failed, setFailed] = useState(false);
  return url && !failed
    ? <img className="books-cover" src={url} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <span className="books-cover-title">{title}</span>;
}

function ShelfBook({ book, active, onSelect }: { book: Book; active: boolean; onSelect: () => void }) {
  const [colors, setColors] = useState<CSSProperties>();
  useEffect(() => {
    if (!book.coverUrl) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.onload = () => setColors(spineColors(image));
    image.src = samplingUrl(book.coverUrl);
    return () => { image.onload = null; };
  }, [book.coverUrl]);

  return (
    <li>
      <button type="button" className="books-volume" style={colors} aria-pressed={active}
        aria-label={book.title} title={book.title} onClick={onSelect}>
        {active
          ? <FaceOutCover key={book.coverUrl} url={book.coverUrl} title={book.title} />
          : <span className="books-spine-title">{book.title}</span>}
      </button>
    </li>
  );
}

export default function BookShelf({ books }: { books: Book[] }) {
  const [page, setPage] = useState(1);
  const [subject, setSubject] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const toolbar = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const ignorePointerClick = useRef(false);
  const subjects = [...new Set(books.flatMap((book) => book.subjects))].sort((a, b) => a.localeCompare(b));
  const matches = subject ? books.filter((book) => book.subjects.includes(subject)) : books;
  const pages = Math.ceil(matches.length / pageSize);
  const visible = matches.slice((page - 1) * pageSize, page * pageSize);
  const selected = visible.find((book) => book.id === selectedId)
    ?? visible.slice(2).find((book) => book.coverUrl)
    ?? visible.find((book) => book.coverUrl)
    ?? visible[0];
  const detail = selected && [selected.authors.join(", "), selected.year].filter(Boolean).join(" · ");

  useEffect(() => {
    const scroller = shelf.current;
    const cover = scroller?.querySelector('[aria-pressed="true"]');
    if (!scroller || !cover) return;
    const offset = cover.getBoundingClientRect().left - scroller.getBoundingClientRect().left;
    scroller.scrollLeft += offset - (scroller.clientWidth - cover.clientWidth) / 2;
  }, [selected?.id]);

  function turnTo(next: number) {
    setSelectedId(undefined);
    setPage(next);
    toolbar.current?.scrollIntoView();
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    ignorePointerClick.current = false;
    if (event.pointerType === "touch") {
      touchStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = touchStart.current;
    if (!start || start.id !== event.pointerId) return;
    touchStart.current = null;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;

    // Browsers can dispatch a click after pointerup, even when the finger moved.
    ignorePointerClick.current = true;
    const index = visible.findIndex((book) => book.id === selected?.id);
    const next = visible[index + (dx < 0 ? 1 : -1)];
    if (next) setSelectedId(next.id);
  }

  return (
    <>
      <div className="ui-filters" ref={toolbar}>
        {subjects.length > 0 && (
          <select className="ui-select" aria-label="Subject" value={subject} onChange={(event) => {
            setSelectedId(undefined);
            setSubject(event.target.value);
            setPage(1);
          }}>
            <option value="">All subjects</option>
            {subjects.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
        <span className="books-count library-filter-end" role="status">{matches.length} {matches.length === 1 ? "book" : "books"}</span>
      </div>
      {selected ? <>
        <div className="books-shelf" ref={shelf}
          onPointerDown={startSwipe}
          onPointerUp={endSwipe}
          onPointerCancel={() => { touchStart.current = null; }}
          onClickCapture={(event) => {
            if (ignorePointerClick.current && event.detail > 0) {
              event.stopPropagation();
            }
          }}>
          <ul className="books-volumes" aria-label="Book shelf" role="list">
            {visible.map((book) => <ShelfBook key={book.id} book={book} active={book.id === selected.id}
              onSelect={() => setSelectedId(book.id)} />)}
          </ul>
        </div>
        <div className="books-details" aria-live="polite">
          <h2>{selected.url
            ? <a href={selected.url} target="_blank" rel="noreferrer">{selected.title}<ArrowUpRight size={18} aria-hidden="true" /></a>
            : selected.title}</h2>
          {detail && <p>{detail}</p>}
        </div>
      </> : <p className="ui-note">No books yet.</p>}
      {pages > 1 && <nav className="ui-pages" aria-label="Book pages">
        <button type="button" disabled={page === 1} onClick={() => turnTo(page - 1)}>Prev</button>
        <span>Page {page} of {pages}</span>
        <button type="button" disabled={page === pages} onClick={() => turnTo(page + 1)}>Next</button>
      </nav>}
    </>
  );
}
