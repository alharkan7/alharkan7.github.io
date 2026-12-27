// Markdown settings shared by the blog build (astro.config.mjs) and runtime rendering.
import remarkGfm from 'remark-gfm'
import remarkSmartypants from 'remark-smartypants'
import rehypeExternalLinks from 'rehype-external-links'

/** @type {import('@astrojs/markdown-remark').AstroMarkdownOptions} */
export const markdownOptions = {
  shikiConfig: {
    theme: 'nord',
  },
  remarkPlugins: [remarkGfm, remarkSmartypants],
  rehypePlugins: [
    [
      rehypeExternalLinks,
      {
        target: '_blank',
      },
    ],
  ],
}
