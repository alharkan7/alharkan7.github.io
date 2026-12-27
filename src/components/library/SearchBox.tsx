import { ArrowRight, ListFilter, LockKeyhole, Search, MessageCircleQuestionMark } from "lucide-react";
import { useEffect, useRef, type SubmitEvent } from "react";
import { librarySources, type LibrarySource } from "../../lib/library-types";
import { sourceIcons } from "./LibraryCard";

interface Props {
  mode?: "search" | "ask";
  askAvailable?: boolean;
  /** Leave out, with the handlers, to submit as a plain form to /library. */
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (event: SubmitEvent<HTMLFormElement>) => void;
  scope?: LibrarySource[];
  onScopeChange?: (scope: LibrarySource[]) => void;
  lockEbooks?: boolean;
  busy?: boolean;
}

export default function SearchBox({ mode = "search", askAvailable, value, onChange, onSubmit, scope, onScopeChange, lockEbooks, busy }: Props) {
  const filter = useRef<HTMLDetailsElement>(null);
  const ask = mode === "ask";
  // An empty scope means every collection, so all boxes start ticked.
  const all = librarySources.map(({ id }) => id);
  const ticked = scope?.length ? scope : all;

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
    <form className="library-form" role="search" action="/library" onSubmit={onSubmit}>
      <details className="library-scope" ref={filter}>
        <summary aria-label={`Choose collections to search${scope?.length ? `, ${scope.length} selected` : ""}`} title="Filter collections">
          <ListFilter size={21} aria-hidden="true" />
          {!!scope?.length && <span className="library-scope-count">{scope.length}</span>}
        </summary>
        <fieldset>
          <legend>Search in</legend>
          {askAvailable && (
            <nav className="library-modes" aria-label="Library mode">
              <a href="/library" aria-current={ask ? undefined : "page"}><Search size={15} aria-hidden="true" />Search</a>
              <a href="/library?mode=ask" aria-current={ask ? "page" : undefined}><MessageCircleQuestionMark size={15} aria-hidden="true" />Ask</a>
            </nav>
          )}
          {librarySources.map(({ id, label }) => {
            const Icon = id === "ebooks" && lockEbooks ? LockKeyhole : sourceIcons[id];
            return <label key={id}>
              <input type="checkbox" name="type" value={id}
                checked={scope ? ticked.includes(id) : undefined} defaultChecked={scope ? undefined : true}
                onChange={scope && ((event) => {
                  const next = all.filter((source) => source === id ? event.target.checked : ticked.includes(source));
                  onScopeChange?.(next.length === all.length ? [] : next);
                })} />
              <Icon size={15} aria-hidden="true" />{label}
            </label>;
          })}
        </fieldset>
      </details>
      <input type="search" name="q" aria-label={ask ? "Ask the library" : "Search the library"}
        placeholder={ask ? "Ask about the collection…" : "Search the library…"} maxLength={ask ? 800 : 160}
        value={value} onChange={onChange && ((event) => onChange(event.target.value))} />
      <button disabled={busy} type="submit" aria-label={ask ? "Ask" : "Search"}>
        <span>{ask ? "Ask" : "Search"}</span>
        <ArrowRight size={17} aria-hidden="true" />
        {!ask && <Search className="library-submit-icon" size={19} aria-hidden="true" />}
      </button>
    </form>
  );
}
