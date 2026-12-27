import { ArrowLeft, ArrowRight, ArrowUpRight, LockKeyhole, X } from "lucide-react";
import { useEffect, useState, type SubmitEvent } from "react";
import { supabase } from "../../lib/supabase";
import LibraryCard from "./LibraryCard";
import SearchBox from "./SearchBox";
import { CollectionNav, ResultChips } from "./CollectionChips";
import { librarySources, type LibraryResponse, type LibrarySource } from "../../lib/library-types";

const pageSize = 18;

function readLocation() {
  const params = new URLSearchParams(window.location.search);
  const types = librarySources.map(({ id }) => id).filter((id) => params.getAll("type").includes(id));
  return {
    query: (params.get("q") ?? "").slice(0, 160),
    // A form sent with every box ticked is the same as no filter.
    sources: types.length === librarySources.length ? [] : types,
    only: librarySources.find(({ id }) => id === params.get("only"))?.id ?? null,
  };
}

export default function LibrarySearch({ askAvailable }: { askAvailable: boolean }) {
  const [initial] = useState(readLocation);
  const [input, setInput] = useState(initial.query);
  const [query, setQuery] = useState(initial.query);
  const [sources, setSources] = useState<LibrarySource[]>(initial.sources);
  const [only, setOnly] = useState<LibrarySource | null>(initial.only);
  const [offset, setOffset] = useState(0);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [response, setResponse] = useState<{ token: string | null; catalog: LibraryResponse }>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setToken(session?.access_token ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (token === undefined) return;
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    sources.forEach((type) => params.append("type", type));
    if (query && only) params.set("only", only);
    const current = new URL(window.location.href);
    if (current.searchParams.has("signin") && !token) params.set("signin", "1");
    current.search = params.toString();
    window.history.replaceState(window.history.state, "", current);
    params.delete("signin");
    // The result chips narrow the search to one collection.
    if (params.has("only")) {
      params.delete("only");
      params.set("type", only!);
    }
    if (offset) params.set("offset", String(offset));

    setResponse(undefined);
    setError(false);
    setLoading(Boolean(query));
    if (!query) return;
    fetch(`/api/library?${params}`, {
      signal: controller.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Search unavailable");
      const catalog: LibraryResponse = await response.json();
      if (!controller.signal.aborted) setResponse({ token, catalog });
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [query, sources, only, offset, token, retry]);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(input.trim());
    setOnly(null);
    setOffset(0);
  }

  function changeScope(scope: LibrarySource[]) {
    setSources(scope);
    setOnly(null);
    setOffset(0);
  }

  function filterResults(source: LibrarySource | null) {
    setOnly(source);
    setOffset(0);
  }

  function clear() {
    setInput("");
    setQuery("");
    setSources([]);
    setOnly(null);
    setOffset(0);
  }

  const signInParams = new URLSearchParams({ signin: "1" });
  if (query) signInParams.set("q", query);
  sources.forEach((type) => signInParams.append("type", type));
  if (query && only) signInParams.set("only", only);
  const data = response?.token === token ? response?.catalog : undefined;
  // Without a search there is no response yet, so fall back to the session.
  const lockEbooks = data ? !data.canBrowseEbooks : token === null;
  const ebooksLocked = lockEbooks && (only ? only === "ebooks" : sources.length === 1 && sources[0] === "ebooks");
  const results = data?.results ?? [];

  return (
    <>
      <div className="library-controls">
        <SearchBox askAvailable={askAvailable} value={input} onChange={setInput} onSubmit={submit} scope={sources} onScopeChange={changeScope}
          lockEbooks={lockEbooks} />
        {query
          ? <ResultChips sources={sources.length ? sources : librarySources.map(({ id }) => id)} selected={only} onSelect={filterResults} />
          : <CollectionNav />}
      </div>
      <section className="library-results" aria-busy={loading} aria-label="Search results">
        {query && <header className="library-results-heading">
          <div>
            <h2 id="library-results-title">Search Results:</h2>
            {/* <p>Matching “{query}”</p> */}
          </div>
          <button className="library-reset" type="button" onClick={clear}>
            <X size={15} aria-hidden="true" /> Clear
          </button>
        </header>}
        {ebooksLocked && <aside className="library-note">
          <LockKeyhole size={19} aria-hidden="true" />
          <span>{token ? "Ebooks are available to the library owner." : "Sign in as the library owner to search ebooks."}</span>
          {!token && <a href={`/library?${signInParams}`}>Sign in <ArrowUpRight size={15} aria-hidden="true" /></a>}
        </aside>}
        {loading && <p className="library-state" role="status">Searching the Library…</p>}
        {error && <div className="library-state" role="alert">
          The library is temporarily unavailable. <button type="button" onClick={() => setRetry((count) => count + 1)}>Try again</button>
        </div>}
        {query && data && results.length === 0 && !ebooksLocked &&
          <p className="library-state" role="status">No matches. Try a different query or select more collections.</p>}
        {results.length > 0 && (
          <>
            {/* <p className="library-result-count" role="status">Showing {offset + 1}–{offset + results.length}</p> */}
            <ul className="library-grid">
              {results.map((result) => <LibraryCard key={`${result.source}:${result.id}`} item={result} />)}
            </ul>
            {(offset > 0 || data?.hasNext) && <nav className="library-pagination" aria-label="Search results pages">
              <button type="button" disabled={offset === 0} onClick={() => setOffset((current) => Math.max(0, current - pageSize))}>
                <ArrowLeft size={16} aria-hidden="true" /> Prev
              </button>
              <button type="button" disabled={!data?.hasNext} onClick={() => setOffset((current) => current + pageSize)}>
                Next <ArrowRight size={16} aria-hidden="true" />
              </button>
            </nav>}
          </>
        )}
      </section>
    </>
  );
}
