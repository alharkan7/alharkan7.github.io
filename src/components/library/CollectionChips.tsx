import { librarySources, type LibrarySource } from "../../lib/library-types";
import { sourceIcons } from "./LibraryCard";

/** Links to each collection's own page. The current one is a way back: it leaves the collection for the whole library. */
export function CollectionNav({ current }: { current?: LibrarySource }) {
  return (
    <nav className="library-filters" aria-label="Collections">
      {librarySources.map(({ id, label, path }) => {
        const Icon = sourceIcons[id];
        const on = current === id;
        return <a key={id} href={on ? "/library" : path} aria-current={on ? "true" : undefined} title={on ? "Back to My Library" : undefined}>
          <Icon size={15} aria-hidden="true" />{label}
        </a>;
      })}
    </nav>
  );
}

/** The same chips while there are results. Choosing one narrows to it, and choosing it again shows everything. */
export function ResultChips({ sources, active, onSelect }: {
  /** Leave out to show every collection. */
  sources?: readonly LibrarySource[];
  active: readonly LibrarySource[];
  onSelect: (source: LibrarySource | null) => void;
}) {
  return (
    <div className="library-filters" role="group" aria-label="Filter results">
      {librarySources.filter(({ id }) => !sources || sources.includes(id)).map(({ id, label }) => {
        const Icon = sourceIcons[id];
        const alone = active.length === 1 && active[0] === id;
        return <button key={id} type="button" aria-pressed={active.includes(id)} title={alone ? "Show all collections" : undefined}
          onClick={() => onSelect(alone ? null : id)}>
          <Icon size={15} aria-hidden="true" />{label}
        </button>;
      })}
    </div>
  );
}
