interface PostModule {
  frontmatter: { title: string; description?: string; publishDate: string };
  file: string;
}

export interface Post {
  title: string;
  description: string;
  date: Date;
  url: string;
}

/** Scroll stories have their own layout, and loading them here would add its styles to every list. */
const modules = Object.values(import.meta.glob<PostModule>(["../posts/*/*.{md,mdx}", "!../posts/scrolly/*"], { eager: true }));

/** The lists of posts. `label` is the short name used in links. */
export const catalogs = {
  blog: { label: "Blog", title: "Blog", description: "On Media, Technology, and Everything in Between" },
  ptm: { label: "Theories", title: "Perspektif Teori Media", description: "Perspektif Teori Media" },
  stories: { label: "Stories", title: "Stories", description: "Stories by al Harkan" },
  misc: { label: "Misc.", title: "Miscellaneous", description: "Miscellaneous Posts by al Harkan" },
  uncategorized: { label: "Uncategorized", title: "Uncategorized", description: "Uncategorized Posts by al Harkan" },
};
export type Category = keyof typeof catalogs;

export const pageSize = 10;

/** Posts in one category, newest first. */
export function getPosts(category: Category): Post[] {
  return modules
    .filter(({ file }) => file.includes(`/posts/${category}/`))
    .map(({ frontmatter, file }) => ({
      title: frontmatter.title,
      description: frontmatter.description ?? "",
      date: new Date(frontmatter.publishDate),
      url: `/${file.split("/").pop()?.split(".").shift() ?? ""}`,
    }))
    .sort((a, b) => b.date.valueOf() - a.date.valueOf());
}

/** Each list starts at its own name and continues with a number, such as /blog and /blog/2. */
export function catalogUrl(category: Category, page = 1) {
  const base = category === "ptm" ? "/theories" : `/${category}`;
  return page === 1 ? base : `${base}/${page}`;
}

/** For getStaticPaths of the numbered pages. */
export function catalogPaths(category: Category) {
  const pages = Math.ceil(getPosts(category).length / pageSize);
  return Array.from({ length: pages }, (_, index) => ({ params: { page: String(index + 1) } }));
}
