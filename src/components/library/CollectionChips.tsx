import { librarySources, type LibrarySource } from "../../lib/library-types";
import { sourceIcons } from "./LibraryCard";

/** Links to each collection's own page. */
export function CollectionNav({ current }: { current?: LibrarySource }) {
  return (
    <nav className="library-filters" aria-label="Collections">
      {librarySources.map(({ id, label, path }) => {
        const Icon = sourceIcons[id];
        return <a key={id} href={path} aria-current={current === id ? "page" : undefined}>
          <Icon size={15} aria-hidden="true" />{label}
        </a>;
      })}
    </nav>
  );
}

/** Narrows the results on screen to one collection. */
export function ResultChips({ sources, selected, onSelect }: {
  sources: readonly LibrarySource[];
  selected: LibrarySource | null;
  onSelect: (source: LibrarySource | null) => void;
}) {
  return (
    <div className="library-filters" role="group" aria-label="Filter results">
      <button type="button" aria-pressed={!selected} onClick={() => onSelect(null)}>All</button>
      {librarySources.filter(({ id }) => sources.includes(id)).map(({ id, label }) => {
        const Icon = sourceIcons[id];
        return <button key={id} type="button" aria-pressed={selected === id} onClick={() => onSelect(id)}>
          <Icon size={15} aria-hidden="true" />{label}
        </button>;
      })}
    </div>
  );
}
