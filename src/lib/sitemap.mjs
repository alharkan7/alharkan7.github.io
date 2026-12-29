import { existsSync, globSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { isUnderRoute, parseProtectedRoutes } from "./protected-routes.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

const env = { ...(existsSync(`${root}.env`) && parseEnv(readFileSync(`${root}.env`, "utf8"))), ...process.env };
const signInRoutes = parseProtectedRoutes(env.NEXT_PUBLIC_PROTECTED_ROUTES || env.PUBLIC_PROTECTED_ROUTES);

/** Tools and sign-in pages, which nobody should land on from a search. */
const utilityRoutes = ["/login", "/logout", "/search"];
/** Its own page asks visitors to sign in. The posts in it are public. */
const privateIndexes = ["/uncategorized"];

const isoDate = (value) => {
  const time = Date.parse(value);
  // Dates are written without a time zone, so read the day back in local time.
  return Number.isNaN(time) ? undefined : new Date(time - new Date(time).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** Publishing dates by path, for posts and for visual pages. */
function readDates() {
  const dates = new Map();
  for (const file of globSync("src/posts/*/*.{md,mdx}", { cwd: root })) {
    const [, date] = readFileSync(root + file, "utf8").match(/^publishDate:\s*['"]?([^'"\n]+)/m) ?? [];
    if (date) dates.set(`/${basename(file).split(".")[0]}`, isoDate(date));
  }
  const featured = readFileSync(`${root}src/content/featured.ts`, "utf8");
  for (const [, date, url] of featured.matchAll(/date: "([^"]+)",\s*url: "([^"]+)"/g)) dates.set(url, isoDate(date));
  return dates;
}

const dates = readDates();

/** For @astrojs/sitemap: drops pages that don't belong in search, and uses the same address as each page's canonical link. */
export function serializeSitemapItem(item) {
  const url = new URL(item.url);
  const path = url.pathname.replace(/\/$/, "");
  // "/1" is the full list of posts. Every other numbered page repeats part of a list.
  if (/\/\d+$/.test(path) && path !== "/1") return undefined;
  if (isUnderRoute(path, [...utilityRoutes, ...signInRoutes]) || privateIndexes.includes(path)) return undefined;
  return { ...item, url: url.origin + (path || "/"), lastmod: dates.get(path) };
}
