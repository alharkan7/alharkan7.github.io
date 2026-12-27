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
