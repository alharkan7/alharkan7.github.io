import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type MouseEvent } from "react";
import type { Book } from "../../lib/library-types";
import "./book-shelf.css";

import { advanceShelfPosition, bookAppearance, bookPageSize, bookSortOptions, markShelfArrival, nextShelfCoverUrls, previewContinuation, readBookSort, shelfHref, shelfLocation, shelfReleasePosition, shelfStep, shelfTurn, shelfWheelDelta, takeShelfArrival, type BookSort } from "../../lib/book-shelf";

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

// Reuse sampled colours across page changes without storing anything in the database.
const sampledSpines = new Map<string, CSSProperties | undefined>();

function ShelfBook({ book, active, moving, eager, index, turn, onSelect }: { book: Book; active: boolean; moving: boolean; eager: boolean; index: number; turn?: number; onSelect: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const [colors, setColors] = useState<CSSProperties>();
  const [failed, setFailed] = useState(false);
  const coverRef = useRef<HTMLImageElement>(null);
  const { shade, pattern } = bookAppearance(book.id);
  useEffect(() => {
    const url = book.coverUrl;
    const cover = coverRef.current;
    if (!url || !cover) return;
    let sample: HTMLImageElement | undefined;
    const sampleCover = () => {
      if (sampledSpines.has(url)) {
        setColors(sampledSpines.get(url));
        return;
      }
      // Never let optional canvas sampling compete with its actual cover.
      sample = new Image();
      sample.crossOrigin = "anonymous";
      sample.referrerPolicy = "no-referrer";
      sample.fetchPriority = "low";
      sample.onload = () => {
        let colors: CSSProperties | undefined;
        // Some hosts permit displaying images, but not reading their pixels.
        try { colors = spineColors(sample!); } catch { /* Keep the generated fallback. */ }
        sampledSpines.set(url, colors);
        setColors(colors);
      };
      sample.onerror = () => { sampledSpines.set(url, undefined); };
      sample.src = samplingUrl(url);
    };
    if (cover.complete) {
      if (cover.naturalWidth > 0) sampleCover();
      else setFailed(true);
    } else cover.addEventListener("load", sampleCover, { once: true });
    return () => {
      cover.removeEventListener("load", sampleCover);
      if (sample) { sample.onload = null; sample.onerror = null; }
    };
  }, [book.coverUrl]);

  const realCover = book.coverUrl && !failed;
  const coverLink = active && !moving ? book.url : null;
  return (
    <li data-book-index={index}>
      <div className="books-volume" style={{
        ...(realCover ? colors : undefined),
        ...(turn === undefined ? {} : { "--book-turn": `${turn}deg` }),
      } as CSSProperties}
        data-shade={shade} data-pattern={pattern} data-sampled={!!realCover && !!colors}
        data-active={active}>
        <span className="books-object">
          <span className="books-spine" aria-hidden="true">
            <span className="books-spine-title">{book.title}</span>
          </span>
          <span className="books-face">
            <span className="books-generated-cover" aria-hidden="true">
              <span className="books-cover-pattern" />
              <span className="books-cover-title">{book.title}</span>
              {book.authors.length > 0 && <span className="books-cover-author">{book.authors.join(", ")}</span>}
            </span>
            {realCover && <img className="books-cover" ref={coverRef} src={book.coverUrl!} alt="" loading={eager ? "eager" : "lazy"}
              fetchPriority={active && eager ? "high" : "auto"} decoding="async"
              draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
            {coverLink && <a className="books-cover-link" href={coverLink} target="_blank" rel="noopener noreferrer"
              aria-label={`Open ${book.title} (new tab)`} title={`Open ${book.title}`} draggable={false} />}
          </span>
        </span>
        {!coverLink && <button type="button" className="books-select" aria-pressed={active}
          aria-label={book.title} title={book.title} onClick={onSelect} />}
      </div>
    </li>
  );
}

type Swipe = {
  id: number; x: number; y: number; horizontal: boolean;
  origin: number; pixels: number; samples: { x: number; time: number }[];
};
type Motion = { position: number; target: number; coasting: boolean; frame: number; time: number; page: number };
type PageSlide = { outgoing: HTMLDivElement; scrollLeft: number; direction: number; duration: number };

function continueIntoCollection() {
  markShelfArrival();
  window.location.assign(previewContinuation);
}

interface BookShelfProps {
  books: Book[];
  initialSearch?: string;
  variant?: "collection" | "preview";
}
export default function BookShelf({ books, initialSearch = "", variant = "collection" }: BookShelfProps) {
  const preview = variant === "preview";
  const [search, setSearch] = useState(initialSearch);
  const [selectedId, setSelectedId] = useState<string>();
  const [motionPosition, setMotionPosition] = useState<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const prefetchedCovers = useRef(new Set<string>());
  const shelfViewport = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const pageSlide = useRef<PageSlide | null>(null);
  const touchStart = useRef<Swipe | null>(null);
  const ignorePointerClick = useRef(false);
  const motion = useRef<Motion | null>(null);
  const wheelTimer = useRef<number | null>(null);
  const wheelHandler = useRef<(event: WheelEvent) => void>(() => {});
  const redirecting = useRef(false);
  const focusSelection = useRef(false);
  const centeredPage = useRef<number | null>(null);
  const { genre, genres, sort, matches, pages, page, visible } = useMemo(() => shelfLocation(books, search), [books, search]);
  const selected = visible.find((book) => book.id === selectedId) ?? visible[0];
  const moving = motionPosition !== null;
  const detail = selected && [selected.authors.join(", "), selected.year].filter(Boolean).join(" · ");

  // The homepage island hydrates when visible; avoid competing with its hero before then.
  useEffect(() => { if (preview) setPreviewReady(true); }, [preview]);

  // Warm just the next page after all current covers settle, with bounded
  // concurrency and low priority. Skip speculative downloads on Data Saver and 2G links.
  useEffect(() => {
    if (preview || !shelf.current) return;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType ?? "")) return;
    const urls = nextShelfCoverUrls(matches, page).filter(url => !prefetchedCovers.current.has(url));
    if (!urls.length) return;

    const pending = new Set(Array.from(shelf.current.querySelectorAll<HTMLImageElement>("img.books-cover"))
      .filter(image => !image.complete));
    let cancelled = false;
    let scheduled = false;
    let cancelSchedule: (() => void) | undefined;
    let cursor = 0;
    function fetchNext() {
      if (cancelled || cursor >= urls.length) return;
      const url = urls[cursor++];
      const image = new Image();
      image.fetchPriority = "low";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      const settle = (loaded: boolean) => {
        image.onload = image.onerror = null;
        if (loaded) prefetchedCovers.current.add(url);
        fetchNext();
      };
      image.onload = () => settle(true);
      image.onerror = () => settle(false);
      image.src = url;
    }
    function schedulePrefetch() {
      if (cancelled || scheduled || pending.size) return;
      scheduled = true;
      const start = () => {
        if (cancelled) return;
        for (let i = 0; i < 3; i++) fetchNext();
      };
      if (typeof window.requestIdleCallback === "function") {
        const handle = window.requestIdleCallback(start, { timeout: 2000 });
        cancelSchedule = () => window.cancelIdleCallback(handle);
      } else {
        const handle = window.setTimeout(start, 150);
        cancelSchedule = () => window.clearTimeout(handle);
      }
    }
    function settled(event: Event) {
      const image = event.currentTarget as HTMLImageElement;
      image.removeEventListener("load", settled);
      image.removeEventListener("error", settled);
      pending.delete(image);
      schedulePrefetch();
    }
    for (const image of pending) {
      image.addEventListener("load", settled);
      image.addEventListener("error", settled);
    }
    schedulePrefetch();
    return () => {
      cancelled = true;
      cancelSchedule?.();
      for (const image of pending) {
        image.removeEventListener("load", settled);
        image.removeEventListener("error", settled);
      }
    };
  }, [matches, page, preview]);

  function stopMotion() {
    if (wheelTimer.current !== null) window.clearTimeout(wheelTimer.current);
    wheelTimer.current = null;
    if (shelfViewport.current) delete shelfViewport.current.dataset.dragging;
    if (motion.current) cancelAnimationFrame(motion.current.frame);
    motion.current = null;
    setMotionPosition(null);
  }

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    const restoreNavigation = () => { redirecting.current = false; };
    window.addEventListener("pageshow", restoreNavigation);
    return () => {
      window.removeEventListener("pageshow", restoreNavigation);
      if (wheelTimer.current !== null) window.clearTimeout(wheelTimer.current);
      wheelTimer.current = null;
      query.removeEventListener("change", update);
      if (motion.current) cancelAnimationFrame(motion.current.frame);
      motion.current = null;
    };
  }, []);

  useEffect(() => {
    if (preview) return;
    function restore() {
      const next = shelfLocation(books, window.location.search);
      if (next.genre === genre && next.sort === sort) preparePageSlide(next.page);
      stopMotion();
      touchStart.current = null;
      setSelectedId(undefined);
      setSearch(window.location.search);
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [books, page, preview, sort, genre]);

  // React delegates wheel events passively, so use a native, shelf-scoped
  // listener to take ownership of scrolling only when the shelf can advance.
  useLayoutEffect(() => { wheelHandler.current = handleWheel; });
  const hasBooks = !!selected;
  useEffect(() => {
    const element = shelfViewport.current;
    if (!element) return;
    const listener = (event: WheelEvent) => wheelHandler.current(event);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, [hasBooks]);

  useLayoutEffect(() => {
    if (moving) return;
    const scroller = shelf.current;
    const cover = scroller?.querySelector<HTMLElement>('.books-volume[data-active="true"]');
    if (!scroller || !cover) return;
    if (focusSelection.current) {
      cover.querySelector<HTMLElement>('.books-cover-link, .books-select')?.focus({ preventScroll: true });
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
  }, [page, selected?.id, moving]);

  // Direct manipulation: interpolate between the actual centres of the two
  // turning volumes, rather than repeatedly scrolling to the nearest book.
  useLayoutEffect(() => {
    if (motionPosition === null) return;
    const scroller = shelf.current;
    if (!scroller) return;
    const position = Math.max(0, Math.min(matches.length - 1, motionPosition));
    const lower = Math.floor(position);
    const upper = Math.ceil(position);
    const first = scroller.querySelector<HTMLElement>(`[data-book-index="${lower}"]`);
    const second = scroller.querySelector<HTMLElement>(`[data-book-index="${upper}"]`);
    const item = first ?? second;
    if (!item) return;
    const viewport = scroller.getBoundingClientRect();
    const centerOf = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect();
      return rect.left - viewport.left + rect.width / 2 + scroller.scrollLeft;
    };
    const center = first && second
      ? centerOf(first) + (centerOf(second) - centerOf(first)) * (position - lower)
      : centerOf(item);
    scroller.scrollLeft = Math.max(0, Math.min(scroller.scrollWidth - scroller.clientWidth, center - scroller.clientWidth / 2));
  }, [motionPosition, page, matches.length]);

  useLayoutEffect(() => {
    const slide = pageSlide.current;
    pageSlide.current = null;
    const incoming = shelf.current;
    if (!slide || !incoming || !shelfViewport.current || reducedMotion) return;

    const { outgoing, scrollLeft, direction, duration } = slide;
    shelfViewport.current.append(outgoing);
    outgoing.scrollLeft = scrollLeft;
    const offset = `${direction * 100}%`;
    const options = { duration, easing: "cubic-bezier(.3, 0, .1, 1)" };
    const exit = outgoing.animate([{ translate: "0" }, { translate: `${-direction * 100}%` }], options);
    const enter = incoming.animate([{ translate: offset }, { translate: "0" }], options);
    const finish = () => {
      outgoing.remove();
      exit.cancel();
      enter.cancel();
    };
    enter.onfinish = finish;
    return finish;
  }, [search, reducedMotion]);

  useLayoutEffect(() => {
    if (preview) return;
    const incoming = shelf.current;
    const arriving = "shelfArrival" in document.documentElement.dataset;
    delete document.documentElement.dataset.shelfArrival;
    if (!incoming?.animate || !arriving || page < 2 || !takeShelfArrival()) return;
    const enter = incoming.animate([{ translate: "100%" }, { translate: "0" }],
      { duration: 560, easing: "cubic-bezier(.3, 0, .1, 1)" });
    return () => enter.cancel();
  }, []);

  function preparePageSlide(nextPage: number, fromPage = page) {
    const current = shelf.current;
    if (preview || nextPage === fromPage || !current?.animate ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Preserve the outgoing row and its scroll position while React replaces the books.
    const outgoing = current.cloneNode(true) as HTMLDivElement;
    outgoing.classList.add("books-shelf-outgoing");
    outgoing.inert = true;
    outgoing.setAttribute("aria-hidden", "true");
    pageSlide.current = {
      outgoing,
      scrollLeft: current.scrollLeft,
      direction: Math.sign(nextPage - fromPage),
      duration: motion.current ? 340 : 560,
    };
  }

  function navigate(nextPage: number, nextGenre = genre, id?: string, nextSort: BookSort = sort) {
    const href = shelfHref(preview ? search : window.location.search, nextPage, nextGenre, nextSort);
    const url = `${window.location.pathname}${href}${window.location.hash}`;
    if (!preview && href !== window.location.search) window.history.pushState(window.history.state, "", url);
    setSearch(href);
    setSelectedId(id);
  }

  function turnTo(next: number) {
    if (next < 1 || next > pages || next === page) return;
    stopMotion();
    preparePageSlide(next);
    navigate(next);
  }

  function step(direction: -1 | 1, keyboard = false) {
    if (!selected) return;
    stopMotion();
    const next = shelfStep(matches, selected.id, direction, preview);
    if (!next) return;
    if (next.kind === "collection") {
      continueIntoCollection();
      return;
    }
    focusSelection.current = keyboard;
    if (next.page === page) setSelectedId(next.id);
    else {
      preparePageSlide(next.page);
      navigate(next.page, genre, next.id);
    }
  }

  function pageLink(event: MouseEvent<HTMLAnchorElement>, next: number) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    turnTo(next);
  }

  function animateMotion(now: number) {
    const current = motion.current;
    if (!current || redirecting.current) return;
    const elapsed = Math.max(1, now - current.time);
    current.time = now;
    current.position = advanceShelfPosition(current.position, current.target, elapsed, current.coasting);

    const last = matches.length - 1;
    if (preview && current.position >= last + .65) {
      redirecting.current = true;
      stopMotion();
      continueIntoCollection();
      return;
    }

    const index = Math.max(0, Math.min(last, Math.round(current.position)));
    const targetPage = Math.floor(index / bookPageSize) + 1;
    setMotionPosition(current.position);
    if (targetPage !== current.page) {
      preparePageSlide(targetPage, current.page);
      current.page = targetPage;
      navigate(targetPage, genre, matches[index].id);
    } else {
      setSelectedId(matches[index].id);
    }

    if (current.coasting && current.position === current.target) {
      stopMotion();
      return;
    }
    current.frame = requestAnimationFrame(animateMotion);
  }

  function beginMotion(origin: number) {
    motion.current = { position: origin, target: origin, coasting: false, frame: 0, time: performance.now(), page };
    setMotionPosition(origin);
    motion.current.frame = requestAnimationFrame(animateMotion);
  }

  function pixelsPerBook(element: HTMLDivElement) {
    return Math.max(70, Math.min(110, element.clientWidth / 4));
  }

  function handleWheel(event: WheelEvent) {
    const element = shelf.current;
    if (!element || !selected || touchStart.current || redirecting.current ||
      event.ctrlKey || event.metaKey || event.altKey || !event.cancelable) return;
    // Read deltaMode first (some browsers choose the wheel units lazily).
    const mode = event.deltaMode;
    const delta = shelfWheelDelta(event.deltaX, event.deltaY, mode,
      pixelsPerBook(element), element.clientWidth);
    if (!delta) return;

    const last = matches.length - 1;
    const max = last + (preview ? 1 : 0);
    const current = motion.current;
    const origin = current?.position ?? matches.findIndex(book => book.id === selected.id);
    const target = wheelTimer.current !== null && current ? current.target : origin;
    // At the true beginning/end, allow vertical wheel input to scroll the page.
    // The home preview still has a forward step into /books?page=2.
    if ((delta < 0 && origin <= .015 && target <= 0) ||
        (delta > 0 && origin >= max - .015 && target >= max)) return;

    event.preventDefault();
    if (wheelTimer.current === null || !current) {
      stopMotion();
      beginMotion(origin);
    } else {
      window.clearTimeout(wheelTimer.current);
    }
    if (!motion.current) return;
    motion.current.target = Math.max(0, Math.min(max, target + delta));
    // Trackpads provide their own inertial wheel events. Accumulate them as
    // travel, then snap once the burst ends, without adding a second fling.
    wheelTimer.current = window.setTimeout(() => {
      wheelTimer.current = null;
      const active = motion.current;
      if (!active) return;
      active.target = shelfReleasePosition(active.target, 0, last, preview, reducedMotion);
      active.coasting = true;
    }, 140);
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    ignorePointerClick.current = false;
    redirecting.current = false;
    if (event.pointerType === "mouse") {
      // Drag the shelf contents with the primary button; do not hijack the
      // browser's native scrollbar or context-menu / middle-click actions.
      if (event.button !== 0) return;
      if (!(event.target instanceof Element) || !event.target.closest(".books-volumes")) {
        stopMotion();
        return;
      }
    } else if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
    if (!selected) return;
    const origin = motion.current?.position ?? matches.findIndex((book) => book.id === selected.id);
    stopMotion(); // Touching the shelf also brakes an in-flight flick.
    touchStart.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false,
      origin, pixels: pixelsPerBook(event.currentTarget),
      samples: [{ x: event.clientX, time: event.timeStamp }],
    };
  }

  function moveSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = touchStart.current;
    if (!start || start.id !== event.pointerId) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      finishSwipe(event, true);
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.horizontal) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        touchStart.current = null;
        if (event.pointerType === "mouse") ignorePointerClick.current = true;
        return;
      }
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
      start.horizontal = true;
      ignorePointerClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "true";
      beginMotion(start.origin);
    }
    start.samples.push({ x: event.clientX, time: event.timeStamp });
    start.samples = start.samples.filter(sample => event.timeStamp - sample.time <= 120);
    if (motion.current) {
      const last = matches.length - 1;
      motion.current.target = Math.max(0, Math.min(last + (preview ? 1 : 0), start.origin - dx / start.pixels));
    }
  }

  function finishSwipe(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const start = touchStart.current;
    if (!start || start.id !== event.pointerId) return;
    touchStart.current = null;
    delete event.currentTarget.dataset.dragging;
    const current = motion.current;
    if (!start.horizontal || !current) return;
    const recent = start.samples.filter(sample => event.timeStamp - sample.time <= 120);
    const first = recent[0];
    const last = recent.at(-1);
    const velocity = !cancelled && first && last && last.time > first.time && event.timeStamp - last.time < 90
      ? (first.x - last.x) / ((last.time - first.time) * start.pixels)
      : 0;
    current.target = shelfReleasePosition(cancelled ? current.position : current.target, velocity,
      matches.length - 1, preview && !cancelled, reducedMotion);
    current.coasting = true;
  }

  const href = (target: number) => `/books${shelfHref(search, target, genre, sort)}`;

  return (
    <section className={`book-shelf book-shelf--${variant}`} aria-label={preview ? "Recent books" : "Books"}>
      {!preview && <div className="ui-filters">
        {genres.length > 0 && (
          <select className="ui-select" aria-label="Genre" value={genre} onChange={(event) => { stopMotion(); navigate(1, event.target.value); }}>
            <option value="">All genres</option>
            {genres.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
        <select className="ui-select" name="sort" aria-label="Order" value={sort} onChange={(event) => {
          stopMotion();
          centeredPage.current = null;
          navigate(1, genre, undefined, readBookSort(event.target.value));
        }}>
          {bookSortOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        <span className="books-count library-filter-end" role="status">{matches.length} {matches.length === 1 ? "book" : "books"}</span>
      </div>}
      {selected ? <>
        <div className="books-shelf-viewport" ref={shelfViewport}
          onPointerDown={startSwipe}
          onPointerMove={moveSwipe}
          onPointerUp={finishSwipe}
          onPointerLeave={(event) => {
            // Before pointer capture starts, leaving the shelf cancels a pending
            // mouse drag; captured drags continue even outside its bounds.
            if (event.pointerType === "mouse" && touchStart.current?.id === event.pointerId &&
                !touchStart.current.horizontal) touchStart.current = null;
          }}
          onPointerCancel={(event) => {
            if (touchStart.current?.id === event.pointerId) finishSwipe(event, true);
          }}
          onLostPointerCapture={(event) => {
            // Moving implicit touch capture from a book to the shelf also fires
            // this event on the book; only a loss of the shelf capture cancels.
            if (event.target === event.currentTarget && touchStart.current?.id === event.pointerId) {
              finishSwipe(event, true);
            }
          }}
          onClickCapture={(event) => {
            if (ignorePointerClick.current && event.detail > 0) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            step(event.key === "ArrowRight" ? 1 : -1, true);
          }}>
          <div className="books-shelf" data-moving={moving} ref={shelf}>
            <ul className="books-volumes" aria-label="Book shelf" role="list">
              {visible.map((book, localIndex) => {
                const index = (page - 1) * bookPageSize + localIndex;
                return <ShelfBook key={book.id} book={book} index={index} active={book.id === selected.id} moving={moving} eager={!preview || previewReady}
                  turn={motionPosition !== null && !reducedMotion ? shelfTurn(index, motionPosition) : undefined}
                  onSelect={(event) => {
                    focusSelection.current = document.activeElement === event.currentTarget || event.detail === 0;
                    stopMotion();
                    setSelectedId(book.id);
                  }} />;
              })}
            </ul>
          </div>
        </div>
        {!preview && <div className="books-details" aria-live="polite">
          <h2>{selected.title}</h2>
          {detail && <p>{detail}</p>}
        </div>}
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
