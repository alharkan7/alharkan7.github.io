import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { supabase } from "../../lib/supabase";
import LibraryCard from "./LibraryCard";
import SearchBox from "./SearchBox";
import { CollectionNav, ResultChips } from "./CollectionChips";
import { librarySources, type LibraryResult, type LibrarySource } from "../../lib/library-types";

type Message = { role: "user" | "assistant"; content: string };

export default function LibraryAsk({ signInPath }: { signInPath: string }) {
  const [sources, setSources] = useState<LibrarySource[]>([]);
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<LibrarySource | null>(null);
  const [result, setResult] = useState<{ results: LibraryResult[]; answerHtml?: string; hasCitations?: boolean }>();
  const [history, setHistory] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState<string | null>();
  const pending = useRef<AbortController>(null);
  const userId = useRef<string | null>(null);

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUserId = session?.user.id ?? null;
      if (nextUserId !== userId.current) {
        resetResult();
        userId.current = nextUserId;
      }
      setToken(session?.access_token ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  function resetResult() {
    pending.current?.abort();
    setBusy(false);
    setResult(undefined);
    setOnly(null);
    setHistory([]);
    setError("");
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = query.trim();
    if (!prompt || busy || !token) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/library/ask", {
        method: "POST",
        signal: controller.signal,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ sources, query: prompt, history: history.slice(-6) }),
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
        <SearchBox mode="ask" askAvailable value={query} onChange={setQuery} onSubmit={submit} busy={busy || !token}
          scope={sources} onScopeChange={(scope) => { setSources(scope); resetResult(); }} />
        {result && result.results.length > 0
          ? <ResultChips sources={result.results.map((item) => item.source)} selected={only} onSelect={setOnly} />
          : <CollectionNav />}
        {!token && <p className="library-note" role="status">
          {token === undefined ? "Checking your session…" : <>Ask is available to the library owner. <a href={signInPath}>Sign in</a></>}
        </p>}
      </div>
      <section className="library-results" aria-busy={busy} aria-label="Answer">
        {busy && <p className="library-state" role="status">Reading your library and writing an answer. This can take up to 20 seconds…</p>}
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
