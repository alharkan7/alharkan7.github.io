import { useEffect, useRef, useState, type SubmitEvent } from "react";
import LibraryCard from "./LibraryCard";
import SearchBox from "./SearchBox";
import { CollectionNav, ResultChips } from "./CollectionChips";
import { librarySources, type LibraryResult, type LibrarySource } from "../../lib/library-types";

type Message = { role: "user" | "assistant"; content: string };

export default function LibraryAsk() {
  const [sources, setSources] = useState<LibrarySource[]>([]);
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<LibrarySource | null>(null);
  const [result, setResult] = useState<{ results: LibraryResult[]; answerHtml?: string; hasCitations?: boolean }>();
  const [history, setHistory] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController>(null);

  useEffect(() => {
    // A question sent from another page, such as the home page.
    const params = new URLSearchParams(window.location.search);
    const question = (params.get("q") ?? "").trim().slice(0, 800);
    if (question) {
      const types = params.getAll("type");
      const scope = librarySources.map(({ id }) => id).filter((id) => types.includes(id));
      setSources(scope);
      setQuery(question);
      ask(question, scope);
      // Reloading should not ask again.
      window.history.replaceState(window.history.state, "", "/library?mode=ask");
    }
    return () => pending.current?.abort();
  }, []);

  function resetResult() {
    pending.current?.abort();
    setBusy(false);
    setResult(undefined);
    setOnly(null);
    setHistory([]);
    setError("");
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = query.trim();
    if (prompt && !busy) ask(prompt, sources);
  }

  async function ask(prompt: string, scope: LibrarySource[]) {
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/library/ask", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sources: scope, query: prompt, history: history.slice(-6) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (controller.signal.aborted) return;
      setResult(data);
      setOnly(null);
      if (data.answer) {
        setHistory((messages) => [...messages, { role: "user", content: prompt },
          { role: "assistant", content: data.answer.slice(0, 1800) }]);
        setQuery("");
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Ask failed.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <div className="library-controls">
        <SearchBox mode="ask" askAvailable value={query} onChange={setQuery} onSubmit={submit} busy={busy}
          scope={sources} onScopeChange={(scope) => { setSources(scope); resetResult(); }} />
        {result && result.results.length > 0
          ? <ResultChips sources={result.results.map((item) => item.source)} selected={only} onSelect={setOnly} />
          : <CollectionNav />}
      </div>
      <section className="library-results" aria-busy={busy} aria-label="Answer">
        {busy && <p className="library-state" role="status">Reading your library and writing an answer. This usually takes about 10 seconds…</p>}
        {error && <p className="library-state" role="alert">{error}</p>}
        {result?.answerHtml && <div className="library-state library-answer" dangerouslySetInnerHTML={{ __html: result.answerHtml }} />}
        {result && result.results.length > 0 && (
          <>
            <header className="library-results-heading"><h2>{result.hasCitations ? "Sources" : "Related items"}</h2></header>
            <ul className="library-grid">
              {result.results.map((item, index) => (!only || item.source === only) && <LibraryCard key={item.id} item={item}
                number={result.hasCitations ? index + 1 : undefined} />)}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
