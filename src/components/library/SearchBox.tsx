import { ArrowRight, ListFilter, LoaderCircle, Search, MessageCircleQuestionMark } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent, type SubmitEvent } from "react";
import { librarySources, scopePath, type LibrarySource } from "../../lib/library-types";
import { sourceIcons } from "./LibraryCard";

// Text on its way from one mode to the other. The router keeps the window between pages. Session storage
// would not do: in development, Astro also opens the next page in a hidden frame, which would take the text.
declare global {
  interface Window { libraryDraft?: string }
}

interface Props {
  mode?: "search" | "ask";
  askAvailable?: boolean;
  /** Leave out, with the handlers, to submit as a plain form to /library. */
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (event: SubmitEvent<HTMLFormElement>) => void;
  /** The collection whose page this is on. The search starts out limited to it. */
  collection?: LibrarySource;
  scope?: LibrarySource[];
  onScopeChange?: (scope: LibrarySource[]) => void;
  /** Results or an answer are on their way. */
  busy?: boolean;
}

export default function SearchBox({ mode = "search", askAvailable, value, onChange, onSubmit, collection, scope: givenScope, onScopeChange, busy }: Props) {
  const [ownScope, setOwnScope] = useState<LibrarySource[]>(collection ? [collection] : []);
  const scope = givenScope ?? ownScope;
  const changeScope = onScopeChange ?? setOwnScope;
  // Without a handler the form opens /library, which replaces this box.
  const [leaving, setLeaving] = useState(false);
  const waiting = busy || leaving;
  const filter = useRef<HTMLDetailsElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const ask = mode === "ask";
  // An empty scope means every collection, so all boxes start ticked.
  const all = librarySources.map(({ id }) => id);
  const ticked = scope.length ? scope : all;
  const single = scope.length === 1 ? librarySources.find(({ id }) => id === scope[0])?.label : undefined;

  // Only fills the box. Searching or asking still waits for the visitor.
  useEffect(() => {
    const text = window.libraryDraft?.slice(0, ask ? 800 : 160);
    window.libraryDraft = undefined;
    if (!text) return;
    if (onChange) onChange(text);
    else if (input.current) input.current.value = text;
  }, []);

  function switchMode(event: MouseEvent<HTMLAnchorElement>) {
    if (event.currentTarget.hasAttribute("aria-current")) return event.preventDefault();
    // These open another tab, and this one keeps its text.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    window.libraryDraft = input.current?.value;
  }

  useEffect(() => {
    const close = (event: Event) => {
      const menu = filter.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        menu.querySelector("summary")?.focus();
      } else if (menu.contains(event.target as Node)) return;
      menu.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <form className="library-form" role="search" action="/library" onSubmit={onSubmit ?? (() => setLeaving(true))}>
      <details className="library-scope" ref={filter}>
        <summary aria-label={`Choose collections to search${scope.length ? `, ${scope.length} selected` : ""}`} title="Filter collections">
          <ListFilter size={17} aria-hidden="true" />
          {!!scope.length && <span className="library-scope-count">{scope.length}</span>}
        </summary>
        <fieldset>
          <legend>Search in</legend>
          {askAvailable && (
            <nav className="library-modes" aria-label="Library mode">
              <a onClick={switchMode} href={scopePath(scope)} aria-current={ask ? undefined : "page"}><Search size={15} aria-hidden="true" />Search</a>
              <a onClick={switchMode} href={`/library?${new URLSearchParams([["mode", "ask"], ...scope.map((id) => ["type", id])])}`} aria-current={ask ? "page" : undefined}><MessageCircleQuestionMark size={15} aria-hidden="true" />Ask</a>
            </nav>
          )}
          {librarySources.map(({ id, label }) => {
            const Icon = sourceIcons[id];
            return <label key={id}>
              <input type="checkbox" name="type" value={id}
                checked={ticked.includes(id)}
                onChange={(event) => {
                  const next = all.filter((source) => source === id ? event.target.checked : ticked.includes(source));
                  changeScope(next.length === all.length ? [] : next);
                }} />
              <Icon size={15} aria-hidden="true" />{label}
            </label>;
          })}
        </fieldset>
      </details>
      <input ref={input} type="search" name="q" aria-label={ask ? "Ask the library" : `Search ${single ?? "the library"}`}
        placeholder={ask ? "Ask about the collection…" : `Search ${single ?? "the library"}…`} maxLength={ask ? 800 : 160}
        value={value} onChange={onChange && ((event) => onChange(event.target.value))} />
      <button type="submit" aria-label={ask ? "Ask" : "Search"}>
        {waiting ? <LoaderCircle className="library-spinner" size={18} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
      </button>
    </form>
  );
}
