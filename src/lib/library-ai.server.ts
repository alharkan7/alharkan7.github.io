import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { LibrarySource } from "./library-types";

const exec = promisify(execFile);

interface Chunk {
  text?: string;
  item?: { key: string; metadata?: { collection?: string; title?: string; source_url?: string } };
}

interface CloudflareResponse {
  result?: { chunks?: Chunk[] };
  chunks?: Chunk[];
  choices?: { message?: { content?: string } }[];
}

let localToken: { value: string; expires: number } | undefined;

function getConfiguration() {
  const token = import.meta.env.CLOUDFLARE_API_TOKEN;
  const account = import.meta.env.CLOUDFLARE_ACCOUNT_ID;
  const instance = import.meta.env.CLOUDFLARE_AI_SEARCH_INSTANCE;
  if ((!token && !import.meta.env.DEV) || !account || !instance || !/^[0-9a-f]{32}$/.test(account)
    || !/^[a-z0-9_]+(?:-[a-z0-9_]+)*$/.test(instance)) return null;
  return {
    token,
    endpoint: `https://api.cloudflare.com/client/v4/accounts/${account}/ai-search/namespaces/default/instances/${instance}`,
  };
}

export const isLibraryAiAvailable = () => Boolean(getConfiguration());

async function getToken(token?: string) {
  if (token) return token;
  if (localToken && localToken.expires > Date.now()) return localToken.value;
  // Local development can use the CLI session without copying its bearer token into .env.
  try {
    const { stdout } = await exec("wrangler", ["auth", "token", "--json"], { timeout: 5000 });
    const credential = JSON.parse(stdout);
    if (typeof credential.token === "string" && credential.token) {
      localToken = { value: credential.token, expires: Date.now() + 5 * 60_000 };
      return localToken.value;
    }
  } catch {
    // Do not log command output from credential helpers.
  }
  throw new Error("Cloudflare credentials unavailable");
}

export async function queryLibraryAi(route: "search" | "chat/completions", body: object, signal: AbortSignal) {
  const configuration = getConfiguration();
  if (!configuration) throw new Error("Cloudflare AI Search is not configured");
  const response = await fetch(`${configuration.endpoint}/${route}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await getToken(configuration.token)}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`Cloudflare AI Search responded with ${response.status}`);
  return await response.json() as CloudflareResponse;
}

// Unrelated text scores up to about 0.57 with the index's embedding model.
const minimumScore = 0.6;
const cacheSize = 200;
const cacheTime = 10 * 60_000;
const callsPerMinute = 30;
const cache = new Map<string, { keys: string[]; expires: number }>();
let calls: number[] = [];

/** Item keys such as "stars--123.md", closest in meaning first. Empty when unavailable, so keyword search still works. */
export async function findSimilarItems(query: string, sources: LibrarySource[]): Promise<string[]> {
  if (!isLibraryAiAvailable() || !sources.length) return [];
  const cacheKey = JSON.stringify([query.toLowerCase(), [...sources].sort()]);
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > now) return cached.keys;

  // Visitors can trigger these billed calls, so cap them per server instance.
  calls = calls.filter((time) => time > now - 60_000);
  if (calls.length >= callsPerMinute) return [];
  calls.push(now);

  try {
    const response = await queryLibraryAi("search", {
      messages: [{ role: "user", content: query }],
      ai_search_options: {
        cache: { enabled: false },
        query_rewrite: { enabled: false },
        retrieval: {
          retrieval_type: "vector", max_num_results: 50, match_threshold: minimumScore,
          filters: { collection: { $in: sources } },
        },
      },
    }, AbortSignal.timeout(3000));
    const keys = [...new Set((response.result?.chunks ?? []).flatMap(({ item }) => item?.key ?? []))];
    cache.delete(cacheKey);
    if (cache.size >= cacheSize) cache.delete(cache.keys().next().value!);
    cache.set(cacheKey, { keys, expires: now + cacheTime });
    return keys;
  } catch (error) {
    console.error("Semantic matching skipped:", error instanceof Error ? error.message : "Unknown error");
    return [];
  }
}
