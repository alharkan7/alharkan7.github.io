import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { navigate } from "astro:transitions/client";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import LibraryCard from "./LibraryCard";
import SearchBox from "./SearchBox";
import { scrollToResults } from "./scroll";
import { CollectionNav, ResultChips } from "./CollectionChips";
import { readScope, scopePath, type LibraryResponse, type LibrarySource } from "../../lib/library-types";

const pageSize = 18;

function readLocation() {
  const params = new URLSearchParams(window.location.search);
  return { query: (params.get("q") ?? "").trim().slice(0, 160), sources: readScope(params) };
}

export default function LibrarySearch({ askAvailable }: { askAvailable: boolean }) {
  const [initial] = useState(readLocation);
  const [input, setInput] = useState(initial.query);
  const [query, setQuery] = useState(initial.query);
  const [sources, setSources] = useState<LibrarySource[]>(initial.sources);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<LibraryResponse>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const section = useRef<HTMLElement>(null);
  // Set by a new search or another page. Switching chips stays put, so the chips don't scroll away.
  const scrollWhenReady = useRef(Boolean(initial.query));

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (query) {
      params.set("q", query);
      sources.forEach((type) => params.append("type", type));
    }
    const current = new URL(window.location.href);
    current.search = params.toString();
    if (!sources.length) current.searchParams.set("type", "all");
    if (!query && sources.length > 1) sources.forEach((type) => current.searchParams.append("type", type));
    window.history.replaceState(window.history.state, "", current);
    if (offset) params.set("offset", String(offset));

    setData(undefined);
    setError(false);
    setLoading(Boolean(query));
    if (!query) return;
    fetch(`/api/library?${params}`, {
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Search unavailable");
      const catalog: LibraryResponse = await response.json();
      if (!controller.signal.aborted) setData(catalog);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [query, sources, offset, retry]);

  useEffect(() => {
    if (!data || !scrollWhenReady.current) return;
    scrollWhenReady.current = false;
    scrollToResults(section.current);
  }, [data]);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = input.trim();
    if (!next) {
      // The same as Clear when there is a search or an individual collection.
      if (query || sources.length === 1) navigate(scopePath(sources));
      return;
    }
    if (data && next === query && offset === 0) return scrollToResults(section.current);
    scrollWhenReady.current = true;
    setQuery(next);
    setOffset(0);
  }

  function changeScope(scope: LibrarySource[]) {
    scrollWhenReady.current = false;
    setSources(scope);
    setOffset(0);
  }

  function turnPage(step: number) {
    scrollWhenReady.current = true;
    setOffset((current) => Math.max(0, current + step));
  }

  const results = data?.results ?? [];

  return (
    <>
      <div className="library-controls">
        <SearchBox askAvailable={askAvailable} value={input} onChange={setInput} onSubmit={submit} scope={sources} onScopeChange={changeScope} busy={loading} />
        {query
          ? <ResultChips active={sources} onSelect={(source) => changeScope(source ? [source] : [])} />
          : <CollectionNav />}
      </div>
      <section ref={section} className="library-results" aria-busy={loading} aria-label="Search results">
        {query && <header className="library-results-heading">
          <div>
            <h2 id="library-results-title">Search Results</h2>
            {/* <p>Matching “{query}”</p> */}
          </div>
          {/* Drops the words but stays in the same collection. */}
          <a className="library-reset" href={scopePath(sources)} aria-label="Clear search">
            <X size={15} aria-hidden="true" /> Clear
          </a>
        </header>}
        {loading && <p className="library-state" role="status">Searching the Library…</p>}
        {error && <div className="library-state" role="alert">
          The library is temporarily unavailable. <button type="button" onClick={() => setRetry((count) => count + 1)}>Try again</button>
        </div>}
        {query && data && results.length === 0 &&
          <p className="library-state" role="status">No matches. Try a different query{sources.length > 0 && <> or <button type="button" onClick={() => changeScope([])}>search all collections</button></>}.</p>}
        {results.length > 0 && (
          <>
            {/* <p className="library-result-count" role="status">Showing {offset + 1}–{offset + results.length}</p> */}
            <ul className="library-grid">
              {results.map((result) => <LibraryCard key={`${result.source}:${result.id}`} item={result} coverUrl={result.coverUrl} />)}
            </ul>
            {(offset > 0 || data?.hasNext) && <nav className="library-pagination" aria-label="Search results pages">
              <button type="button" disabled={offset === 0} onClick={() => turnPage(-pageSize)}>
                <ArrowLeft size={16} aria-hidden="true" /> Prev
              </button>
              <button type="button" disabled={!data?.hasNext} onClick={() => turnPage(pageSize)}>
                Next <ArrowRight size={16} aria-hidden="true" />
              </button>
            </nav>}
          </>
        )}
        {query && !loading && <p className="library-state library-writing">
          <a href={`/search?${new URLSearchParams({ q: query })}`}>Search my blog for “{query}” →</a>
        </p>}
      </section>
    </>
  );
}
