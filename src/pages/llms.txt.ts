import type { APIRoute } from "astro";
import { featuredProjects } from "../content/featured";
import { allApps, apps, beeblio, profile, socials } from "../content/profile";
import { publications, scholarProfileUrl } from "../content/publications";
import { librarySources } from "../lib/library-types";
import { isUnderRoute, parseProtectedRoutes } from "../lib/protected-routes.mjs";

export const prerender = true;

interface Post {
  frontmatter: { title: string; description?: string; publishDate: string };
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
    .filter(({ title, path, date }) => title && !Number.isNaN(date.valueOf()) && !isUnderRoute(path, signInRoutes))
    .sort((a, b) => b.date.valueOf() - a.date.valueOf());

  const publicProjects = featuredProjects.filter(({ url }) => {
    const target = new URL(url, site);
    return target.origin !== site?.origin || !isUnderRoute(target.pathname.replace(/(.)\/$/, "$1"), signInRoutes);
  });
  const researchProjects = publicProjects.filter(({ type }) => type === "research");
  const projectLink = ({ title, url, type, date }: (typeof featuredProjects)[number]) =>
    link(title, url, [type, date.slice(0, 4)].filter(Boolean).join(", "));

  const text = `# ${profile.name}

> ${profile.intro} Founder of ${beeblio.name}.

This is ${profile.name}'s personal site. It brings together a blog, interactive data stories, research projects and publications, a searchable personal library, and apps ${profile.name} has built. Pages are in English or Indonesian. ${beeblio.name} is ${beeblio.about.charAt(0).toLowerCase() + beeblio.about.slice(1)}

${profile.more.join("\n\n").replaceAll("I’ve", `${profile.name} has`).replaceAll("I can help you", `${profile.name} can help`)}

## About

${link("Home", "/", "Profile, library search, data stories, blog, apps, and research")}
${link("Contact", "/contact", "Every way to get in touch, and a short background")}
${socials.map(({ label, url }) => link(label, url)).join("\n")}
${link("Schedule a call", profile.calendar)}

## Research

Research projects and academic publications, maintained from the homepage Research section and Google Scholar.

${link("Research", "/#research", "Research projects and selected publications")}
${link("Google Scholar", scholarProfileUrl, "Academic publications and citations")}
${researchProjects.map(projectLink).join("\n")}
${publications.map(({ title, authors, year, url }) => link(title, url, `${authors} (${year})`)).join("\n")}

## Data Stories

Interactive visualizations, research, statistical analysis, maps, timelines, and dashboards. Research projects also appear in the Research section above.

${link("All Data Stories", "/data", "Browse and filter the complete catalogue")}
${publicProjects.map(projectLink).join("\n")}

## Apps

${apps.map(({ name, url, about }) => link(name, url, about)).join("\n")}
${link("All apps", allApps.url)}

## Library

Things ${profile.name} has saved, watched, and read. These are curated resources, not necessarily authored by ${profile.name}. The library supports keyword search and, when available, AI-assisted Ask mode with sources. Some resources may require sign-in.

${link("Search the library", "/library", "Add ?q= and a search term")}
${librarySources.filter(({ path }) => !isUnderRoute(path, signInRoutes)).map(({ label, path }) => link(label, path)).join("\n")}

## Blog

${link("All blog posts", "/blog", "Browse articles about media, technology, and other topics")}
${link("Search my blog", "/search", "Search posts and data stories with ?q= and a search term")}
${posts.map(({ title, path, description, date }) => link(title, path, [String(date.getFullYear()), shorten(oneLine(description ?? ""))].filter(Boolean).join(". "))).join("\n")}

## Optional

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
