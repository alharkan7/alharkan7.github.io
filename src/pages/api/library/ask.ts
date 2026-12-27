import type { APIRoute } from "astro";
import { canBrowseEbooks } from "../../../lib/library-auth.server";
import { isLibraryAiAvailable, queryLibraryAi } from "../../../lib/library-ai.server";
import { answerInstructions, answerModel, formatAnswer } from "../../../lib/library-answer";
import { renderUntrustedMarkdown } from "../../../lib/markdown.server";
import { librarySources, type LibraryResult } from "../../../lib/library-types";

export const prerender = false;

const headers = { "Cache-Control": "private, no-store", Vary: "Authorization" };

const sourceIds = librarySources.map(({ id }) => id);

export const POST: APIRoute = async ({ request }) => {
  if (!isLibraryAiAvailable()) return Response.json({ error: "Ask is unavailable." }, { status: 404, headers });

  try {
    if (!await canBrowseEbooks(request.headers.get("Authorization"))) {
      return Response.json({ error: "Sign in as the library owner." }, { status: 403, headers });
    }
    const raw = await request.text();
    const input = raw.length <= 14000 ? JSON.parse(raw) : null;
    if (!input || typeof input.query !== "string"
      || !input.query.trim() || input.query.length > 800
      || !Array.isArray(input.sources) || input.sources.length > sourceIds.length
      || input.sources.some((id: unknown) => !sourceIds.some((source) => source === id))
      || !Array.isArray(input.history) || input.history.length > 6
      || input.history.some((message: { role?: string; content?: string } | null) =>
        !message || (message.role !== "user" && message.role !== "assistant")
        || typeof message.content !== "string" || message.content.length > 1800)) {
      return Response.json({ error: "Invalid question." }, { status: 400, headers });
    }

    const allowed = input.sources.length > 0 ? input.sources : sourceIds;
    const response = await queryLibraryAi("chat/completions", {
      model: answerModel,
      messages: [
        { role: "system", content: answerInstructions },
        ...input.history.map(({ role, content }: { role: string; content: string }) => ({ role, content })),
        { role: "user", content: input.query.trim() },
      ],
      ai_search_options: {
        cache: { enabled: false },
        query_rewrite: { enabled: input.history.length > 0 },
        retrieval: { max_num_results: 15, filters: { collection: { $in: allowed } } },
      },
    }, AbortSignal.timeout(45000));
    const chunks = response.chunks;
    const results = new Map<string, LibraryResult>();
    for (const { item, text } of chunks ?? []) {
      const source = sourceIds.find((id) => id === item?.metadata?.collection);
      if (!item || !source || !allowed.includes(source) || results.has(item.key)) continue;
      const url = item.metadata?.source_url;
      results.set(item.key, {
        source, id: item.key, title: item.metadata?.title ?? item.key,
        description: text?.replace(/^# .+\n*/, "").trim().slice(0, 300) || null,
        // Indexed ebooks only link back to this library.
        detail: null, url: source !== "ebooks" && typeof url === "string" && /^https?:\/\//.test(url) ? url : null,
      });
    }
    const content = results.size > 0
      ? response.choices?.[0]?.message?.content
      : "I couldn’t find anything about that in the selected collections.";
    if (!content) throw new Error("Cloudflare AI Search returned no answer");
    const { markdown, plain, cited } = formatAnswer(content, results);
    return Response.json({
      results: cited.length ? cited : Array.from(results.values()), hasCitations: cited.length > 0,
      answer: plain, answerHtml: await renderUntrustedMarkdown(markdown),
    }, { headers });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ error: "Invalid question." }, { status: 400, headers });
    }
    console.error("Library ask request failed", error instanceof Error ? error.name : "Unknown error");
    return Response.json({ error: "Ask is temporarily unavailable." }, { status: 503, headers });
  }
};
