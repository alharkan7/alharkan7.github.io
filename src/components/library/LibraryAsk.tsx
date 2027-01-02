import { ArrowUp, X } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent, type SubmitEvent } from "react";
import { flushSync } from "react-dom";
import LibraryCard from "./LibraryCard";
import SearchBox from "./SearchBox";
import { scrollBehavior, scrollToResults } from "./scroll";
import { CollectionNav, ResultChips } from "./CollectionChips";
import { libraryAskPath, readScope, type LibraryResult, type LibrarySource } from "../../lib/library-types";

type Message = { role: "user" | "assistant"; content: string };

export default function LibraryAsk() {
  const [sources, setSources] = useState(() => readScope(new URLSearchParams(window.location.search)));
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<LibrarySource | null>(null);
  /** The number of the last citation followed. */
  const [cited, setCited] = useState<number>();
  const [result, setResult] = useState<{ results: LibraryResult[]; answerHtml?: string; hasCitations?: boolean }>();
  const [history, setHistory] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController>(null);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    // A question sent from another page, such as the home page.
    const params = new URLSearchParams(window.location.search);
    const question = (params.get("q") ?? "").trim().slice(0, 800);
    if (question) {
      setQuery(question);
      ask(question, sources);
      // Reloading should not ask again.
      window.history.replaceState(window.history.state, "", libraryAskPath(sources));
    }
    return () => pending.current?.abort();
  }, []);

  useEffect(() => {
    if (result) scrollToResults(section.current);
  }, [result]);

  function resetResult() {
    pending.current?.abort();
    setBusy(false);
    setResult(undefined);
    setOnly(null);
    setCited(undefined);
    setHistory([]);
    setError("");
  }

  /** Back to an empty Ask box, in the same collections. The next question starts a new conversation. */
  function clear() {
    // Hold the page's height for the way up. Losing the answer would otherwise cut the scroll short.
    const area = section.current;
    if (area) {
      area.style.minHeight = `${area.offsetHeight}px`;
      setTimeout(() => { area.style.minHeight = ""; }, 1000);
    }
    resetResult();
    setQuery("");
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
    // The button is gone, so move on to the box. On touch screens that would open the keyboard.
    if (matchMedia("(hover: hover)").matches) {
      document.querySelector<HTMLElement>('.library-form input[type="search"]')?.focus({ preventScroll: true });
    }
  }

  // Not left to the link itself: Astro's router can take it for a new page, which would lose the answer.
  function followCitation(event: MouseEvent) {
    const link = (event.target as Element).closest('a[href^="#source-"]');
    if (!link) return;
    event.preventDefault();
    // The cited card may be filtered out, so bring it back first.
    flushSync(() => {
      setOnly(null);
      setCited(Number(link.getAttribute("href")!.slice("#source-".length)));
    });
    const card = document.querySelector<HTMLElement>(link.getAttribute("href")!);
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ behavior: scrollBehavior() });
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
      setCited(undefined);
      if (data.answer) {
        setHistory((messages) => [...messages, { role: "user", content: prompt },
          { role: "assistant", content: data.answer.slice(0, 1800) }]);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Ask failed.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const found = [...new Set(result?.results.map(({ source }) => source))];

  return (
    <>
      <div className="library-controls">
        <SearchBox mode="ask" askAvailable value={query} onChange={setQuery} onSubmit={submit} busy={busy}
          scope={sources} onScopeChange={(scope) => { setSources(scope); resetResult(); }} />
        {found.length === 0 ? <CollectionNav />
          : found.length > 1 && <ResultChips sources={found} active={only ? [only] : []} onSelect={setOnly} />}
      </div>
      <section ref={section} className="library-results" aria-busy={busy} aria-label="Answer">
        {(busy || error || result) && <header className="library-results-heading">
          <h2>Answer</h2>
          <button className="library-reset" type="button" onClick={clear} aria-label={result ? "Clear answer" : "Clear question"}>
            <X size={15} aria-hidden="true" /> Clear
          </button>
        </header>}
        {busy && <p className="library-state" role="status">Reading your library and writing an answer. This usually takes about 10 seconds…</p>}
        {error && <p className="library-state" role="alert">{error}</p>}
        {result?.answerHtml && <div className="library-state library-answer" onClick={followCitation} dangerouslySetInnerHTML={{ __html: result.answerHtml }} />}
        {result && result.results.length > 0 && (
          <>
            <header className="library-results-heading">
              <h2>{result.hasCitations ? "Sources" : "Related items"}</h2>
              <button className="library-reset" type="button" onClick={() => scrollToResults(section.current)}>
                <ArrowUp size={15} aria-hidden="true" /> Back to answer
              </button>
            </header>
            <ul className="library-grid">
              {result.results.map((item, index) => (!only || item.source === only) && <LibraryCard key={item.id} item={item}
                number={result.hasCitations ? index + 1 : undefined} cited={cited === index + 1} />)}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
