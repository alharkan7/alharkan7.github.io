import { createMarkdownProcessor, type RemarkPlugin } from "@astrojs/markdown-remark";
import { markdownOptions } from "./markdown-options.mjs";

interface Node {
  type: string;
  value?: string;
  alt?: string;
  url?: string;
  children?: Node[];
}

// Model output can repeat text from saved pages, so drop raw HTML, remote images and script URLs.
const clean = (node: Node) => {
  if (node.type === "html") node.type = "text";
  if (node.type === "image" || node.type === "imageReference") {
    node.type = "text";
    node.value = node.alt ?? "";
  }
  if ((node.type === "link" || node.type === "definition") && !/^(https?:|mailto:|#source-\d+$)/i.test(node.url ?? "")) node.url = "";
  node.children?.forEach(clean);
};
const remarkUntrusted: RemarkPlugin = () => (tree) => clean(tree as Node);

let processor: ReturnType<typeof createMarkdownProcessor> | undefined;

export async function renderUntrustedMarkdown(markdown: string) {
  processor ??= createMarkdownProcessor({
    ...markdownOptions,
    remarkPlugins: [...markdownOptions.remarkPlugins!, remarkUntrusted],
  });
  return (await (await processor).render(markdown)).code;
}

// Card previews are small and already link to the item, so keep the formatting and drop the rest.
const preview = (node: Node) => {
  if (node.type === "html") {
    node.type = "text";
    node.value = (node.value ?? "").replace(/<!--[\s\S]*?(-->|$)|<\/?[a-z][^>]*>?/gi, " ");
  }
  node.children = node.children?.filter((child) => !["image", "imageReference", "thematicBreak", "definition"].includes(child.type))
    .flatMap((child) => {
      preview(child);
      if (child.type === "link" || child.type === "linkReference") return child.children ?? [];
      if (child.type === "heading") return [{ type: "paragraph", children: [{ type: "strong", children: child.children }] }];
      return [child];
    });
};
const remarkPreview: RemarkPlugin = () => (tree) => preview(tree as Node);

let previewProcessor: ReturnType<typeof createMarkdownProcessor> | undefined;

/** Renders an excerpt of a saved page, such as a README, for a source card. */
export async function renderExcerptMarkdown(markdown: string) {
  previewProcessor ??= createMarkdownProcessor({
    ...markdownOptions,
    syntaxHighlight: false,
    remarkPlugins: [...markdownOptions.remarkPlugins!, remarkPreview],
    rehypePlugins: [],
  });
  return (await (await previewProcessor).render(markdown)).code;
}
