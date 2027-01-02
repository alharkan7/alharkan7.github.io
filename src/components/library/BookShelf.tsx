import { ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type MouseEvent } from "react";
import type { Book } from "../../lib/library-types";
import "./book-shelf.css";

import { adjacentBook, bookAppearance, shelfHref, shelfLocation } from "../../lib/book-shelf";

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
    "--spine-color": `rgb(${rgb.join(" ")})`,
    "--spine-ink": luminance > 0.179 ? "black" : "white",
  } as CSSProperties;
}

function ShelfBook({ book, active, onSelect }: { book: Book; active: boolean; onSelect: () => void }) {
  const [colors, setColors] = useState<CSSProperties>();
  const [failed, setFailed] = useState(false);
  const { shade, pattern } = bookAppearance(book.id);
  useEffect(() => {
    if (!book.coverUrl) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.onload = () => {
      // A cover may display even when its host disallows sampling pixels.
      try { setColors(spineColors(image)); } catch { /* Keep the generated fallback. */ }
    };
    image.src = samplingUrl(book.coverUrl);
    return () => { image.onload = null; };
  }, [book.coverUrl]);

  const realCover = book.coverUrl && !failed;
  return (
    <li>
      <button type="button" className="books-volume" style={realCover ? colors : undefined}
        data-shade={shade} data-pattern={pattern} data-sampled={!!realCover && !!colors}
        aria-pressed={active} aria-label={book.title} title={book.title} onClick={onSelect}>
        <span className="books-object" aria-hidden="true">
          <span className="books-back" />
          <span className="books-fore-edge" />
          <span className="books-top" />
          <span className="books-bottom" />
          <span className="books-spine">
            <span className="books-spine-title">{book.title}</span>
          </span>
          <span className="books-face">
            <span className="books-generated-cover">
              <span className="books-cover-pattern" />
              <span className="books-cover-title">{book.title}</span>
              {book.authors.length > 0 && <span className="books-cover-author">{book.authors.join(", ")}</span>}
            </span>
            {realCover && <img className="books-cover" src={book.coverUrl!} alt="" loading={active ? "eager" : "lazy"}
              draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
          </span>
        </span>
      </button>
    </li>
  );
}

type Swipe = { id: number; x: number; y: number; horizontal: boolean };

interface BookShelfProps {
  books: Book[];
  initialSearch?: string;
  variant?: "collection" | "preview";
}
export default function BookShelf({ books, initialSearch = "", variant = "collection" }: BookShelfProps) {
  const preview = variant === "preview";
  const [search, setSearch] = useState(initialSearch);
  const [selectedId, setSelectedId] = useState<string>();
  const shelf = useRef<HTMLDivElement>(null);
  const touchStart = useRef<Swipe | null>(null);
  const ignorePointerClick = useRef(false);
  const focusSelection = useRef(false);
  const centeredPage = useRef<number | null>(null);
  const { subject, subjects, matches, pages, page, visible } = useMemo(() => shelfLocation(books, search), [books, search]);
  const selected = visible.find((book) => book.id === selectedId) ?? visible[0];
  const detail = selected && [selected.authors.join(", "), selected.year].filter(Boolean).join(" · ");

  useEffect(() => {
    if (preview) return;
    function restore() {
      setSelectedId(undefined);
      setSearch(window.location.search);
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [preview]);

  useEffect(() => {
    const scroller = shelf.current;
    const cover = scroller?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!scroller || !cover) return;
    if (focusSelection.current) {
      cover.focus({ preventScroll: true });
      focusSelection.current = false;
    }

    const samePage = centeredPage.current === page;
    centeredPage.current = page;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = scroller.scrollLeft;
    const startTime = performance.now();
    let frame = 0;
    // The selected item's width changes while it turns. Measure its layout each
    // frame so the active book stays in view instead of jumping after the turn.
    function center(now: number) {
      if (!scroller || !cover) return;
      const item = cover.parentElement!;
      const offset = item.getBoundingClientRect().left - scroller.getBoundingClientRect().left;
      const target = Math.max(0, Math.min(scroller.scrollWidth - scroller.clientWidth,
        scroller.scrollLeft + offset - (scroller.clientWidth - item.clientWidth) / 2));
      const t = !samePage || reduced ? 1 : Math.min(1, (now - startTime) / 620);
      scroller.scrollLeft = start + (target - start) * (1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(center);
    }
    center(startTime);
    return () => cancelAnimationFrame(frame);
  }, [page, selected?.id]);

  function navigate(nextPage: number, nextSubject = subject, id?: string) {
    const href = shelfHref(preview ? search : window.location.search, nextPage, nextSubject);
    const url = `${window.location.pathname}${href}${window.location.hash}`;
    if (!preview && href !== window.location.search) window.history.pushState(window.history.state, "", url);
    setSearch(href);
    setSelectedId(id);
  }

  function turnTo(next: number) {
    if (next >= 1 && next <= pages && next !== page) navigate(next);
  }

  function step(direction: -1 | 1, keyboard = false) {
    if (!selected) return;
    const next = adjacentBook(matches, selected.id, direction);
    if (!next) return;
    focusSelection.current = keyboard;
    if (next.page === page) setSelectedId(next.id);
    else navigate(next.page, subject, next.id);
  }

  function pageLink(event: MouseEvent<HTMLAnchorElement>, next: number) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    turnTo(next);
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    ignorePointerClick.current = false;
    if (event.pointerType === "touch" || event.pointerType === "pen") {
      touchStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
    }
  }

  function moveSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = touchStart.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.horizontal) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        touchStart.current = null;
        return;
      }
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
      start.horizontal = true;
      ignorePointerClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "true";
    }
    // A small amount of resistance lets the shelf lean and move with the finger.
    const drag = Math.max(-36, Math.min(36, dx * .24));
    event.currentTarget.style.setProperty("--shelf-drag", `${drag}px`);
    event.currentTarget.style.setProperty("--shelf-tilt", `${drag * .28}deg`);
  }

  function resetSwipe(element: HTMLDivElement) {
    touchStart.current = null;
    delete element.dataset.dragging;
    element.style.removeProperty("--shelf-drag");
    element.style.removeProperty("--shelf-tilt");
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = touchStart.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    resetSwipe(event.currentTarget);
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    ignorePointerClick.current = true;
    step(dx < 0 ? 1 : -1);
  }

  const href = (target: number) => `/books${shelfHref(search, target, subject)}`;

  return (
    <section className={`book-shelf book-shelf--${variant}`} aria-label={preview ? "Recent books" : "Books"}>
      {!preview && <div className="ui-filters">
        {subjects.length > 0 && (
          <select className="ui-select" aria-label="Subject" value={subject} onChange={(event) => navigate(1, event.target.value)}>
            <option value="">All subjects</option>
            {subjects.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
        <span className="books-count library-filter-end" role="status">{matches.length} {matches.length === 1 ? "book" : "books"}</span>
      </div>}
      {selected ? <>
        <div className="books-shelf" ref={shelf}
          onPointerDown={startSwipe}
          onPointerMove={moveSwipe}
          onPointerUp={endSwipe}
          onPointerCancel={(event) => {
            if (touchStart.current?.id === event.pointerId) resetSwipe(event.currentTarget);
          }}
          onLostPointerCapture={(event) => {
            // Moving implicit touch capture from a book to the shelf also fires
            // this event on the book; only a loss of the shelf capture cancels.
            if (event.target === event.currentTarget && touchStart.current?.id === event.pointerId) {
              resetSwipe(event.currentTarget);
            }
          }}
          onClickCapture={(event) => {
            if (ignorePointerClick.current && event.detail > 0) event.stopPropagation();
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            step(event.key === "ArrowRight" ? 1 : -1, true);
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
      {!preview && pages > 1 && <nav className="ui-pages" aria-label="Book pages">
        {page > 1 ? <a href={href(page - 1)} rel="prev" onClick={(event) => pageLink(event, page - 1)}>Prev</a> : <span aria-disabled="true">Prev</span>}
        <label className="whitespace-nowrap">
          Page&nbsp;
          <select aria-label="Book page" value={page} onChange={(event) => turnTo(Number(event.target.value))}>
            {Array.from({ length: pages }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
          </select>
          &nbsp;of {pages}
        </label>
        {page < pages ? <a href={href(page + 1)} rel="next" onClick={(event) => pageLink(event, page + 1)}>Next</a> : <span aria-disabled="true">Next</span>}
      </nav>}
    </section>
  );
}
