import type { APIRoute } from "astro";
import { featuredProjects } from "../content/featured";
import { allApps, apps, profile, socials } from "../content/profile";
import { librarySources } from "../lib/library-types";
import { isUnderRoute, parseProtectedRoutes } from "../lib/protected-routes.mjs";

export const prerender = true;

interface Post {
  frontmatter: { title: string; description: string; publishDate: string };
  file: string;
}

const signInRoutes = parseProtectedRoutes(
  import.meta.env.NEXT_PUBLIC_PROTECTED_ROUTES || import.meta.env.PUBLIC_PROTECTED_ROUTES,
);

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const shorten = (text: string, limit = 200) =>
  text.length <= limit ? text : `${text.slice(0, limit).replace(/\s+\S*$/, "")}…`;

/** A guide to the site for AI agents, in the format described at llmstxt.org. */
export const GET: APIRoute = ({ site }) => {
  const link = (name: string, url: string, about = "") =>
    `- [${oneLine(name).replace(/[\\[\]]/g, "\\$&")}](${new URL(url, site).href})${about && `: ${oneLine(about)}`}`;

  const posts = Object.values(import.meta.glob<Post>("../posts/blog/*.{md,mdx}", { eager: true }))
    .map(({ frontmatter, file }) => ({
      ...frontmatter,
      date: new Date(frontmatter.publishDate),
      path: `/${file.split("/").pop()?.split(".").shift() ?? ""}`,
    }))
    .filter(({ path }) => !isUnderRoute(path, signInRoutes))
    .sort((a, b) => b.date.valueOf() - a.date.valueOf());

  const text = `# ${profile.name}

> ${profile.intro}

This is ${profile.name}'s personal site. It holds a blog, interactive data stories, a searchable personal library, and links to apps ${profile.name} has built. Pages are in English or Indonesian.

${profile.more.join("\n\n").replaceAll("I’ve", `${profile.name} has`).replaceAll("I can help you", `${profile.name} can help`)}

## About

${link("Contact", "/contact", "Every way to get in touch, and a short background")}
${socials.map(({ label, url }) => link(label, url)).join("\n")}
${link("Schedule a call", profile.calendar)}

## Data Stories

Interactive data visualizations and research.

${featuredProjects.map(({ title, url, type, date }) => link(title, url, `${type}, ${date.slice(0, 4)}`)).join("\n")}

## Apps

${apps.map(({ name, url, about }) => link(name, url, about)).join("\n")}
${link("All apps", allApps.url)}

## Library

Things ${profile.name} has saved, watched, and read. These are other people's work, collected here.

${link("Search the library", "/library", "Add ?q= and a search term")}
${librarySources.map(({ label, path }) => link(label, path)).join("\n")}

## Blog

${posts.map(({ title, path, description, date }) => link(title, path, `${date.getFullYear()}. ${shorten(oneLine(description))}`)).join("\n")}

## Optional

${link("All posts", "/blog")}
${link("RSS feed", "/rss.xml", "Every post, with dates")}
${link("Sitemap", "/sitemap-index.xml")}
${link("Theories", "/theories", "Doctoral coursework on viral-based policy in Indonesia, in Indonesian")}
${link("Stories", "/stories")}
${link("Misc.", "/misc")}
${link("Threads", "/threads")}
${link("Reels", "/reels")}
`;

  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
