import { defineConfig } from 'astro/config'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import svelte from '@astrojs/svelte'
import mdx from '@astrojs/mdx'
import { unified } from '@astrojs/markdown-remark'
import { markdownOptions } from './src/lib/markdown-options.mjs'
import { serializeSitemapItem } from './src/lib/sitemap.mjs'
import react from "@astrojs/react"
import icon from "astro-icon"
import vercel from "@astrojs/vercel"
import sitemap from '@astrojs/sitemap'
import tailwind from 'tailwindcss'
import autoprefixer from 'autoprefixer'

const require = createRequire(import.meta.url)
const requireSatori = createRequire(require.resolve('satori'))
const requireOpenType = createRequire(requireSatori.resolve('@shuding/opentype.js'))
// HarfBuzz loads its WASM by filename, which Vercel's dependency trace misses.
const harfBuzzWasm = pathToFileURL(requireOpenType.resolve('harfbuzzjs/hb.wasm')).href

export default defineConfig({
  vite: {
    // A build bundles production React. Sharing this cache would break a dev server that is running.
    cacheDir: process.argv.includes('build') ? 'node_modules/.vite-build' : 'node_modules/.vite',
    envPrefix: ['VITE_', 'PUBLIC_', 'NEXT_PUBLIC_'],
    css: {
      postcss: { plugins: [tailwind(), autoprefixer()] },
    },
    server: {
      allowedHosts: ['.trycloudflare.com', 'localhost'],
      strictPort: true,
    },
  },
  server: {
    host: true,
    port: 4321,
  },
  site: 'https://www.raihankalla.id',
  output: 'server',
  adapter: vercel({ includeFiles: [harfBuzzWasm] }),
  security: {
    directives: {
      'script-src': [
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        'd3js.org',
        'platform.twitter.com',
        'apis.google.com',
        '*.firebaseapp.com',
        'localhost:4321',
        '*.googleapis.com'
      ],
      'frame-src': [
        "'self'",
        'platform.twitter.com',
        'accounts.google.com',
        '*.firebaseapp.com',
        'localhost:4321',
        '*.google.com'
      ],
      'connect-src': [
        "'self'",
        'identitytoolkit.googleapis.com',
        '*.firebaseio.com',
        '*.firebase.com',
        'localhost:4321',
        '*.googleapis.com',
        'securetoken.googleapis.com'
      ],
      'frame-ancestors': ["'self'"],
      'cross-origin-opener-policy': ['unsafe-none'],
      'cross-origin-embedder-policy': ['unsafe-none'],
      'cross-origin-resource-policy': ['cross-origin']
    }
  },
  integrations: [svelte(), mdx(
    //   {
    //   remarkPlugins: [remarkGfm, remarkSmartypants],
    //   rehypePlugins: [
    //     [
    //       rehypeExternalLinks,
    //       {
    //         target: '_blank',
    //       },
    //     ],
    //   ],
    //   shikiConfig: {
    //     theme: 'nord',
    //   },
    // }
  ), react(), sitemap({
    // Rendered on request, so the sitemap cannot discover them.
    customPages: ['videos', 'bookmarks', 'stars'].map((page) => `https://www.raihankalla.id/${page}/`),
    serialize: serializeSitemapItem,
  }), icon({
    include: {
      lucide: ['*'],
      'simple-icons': ['*']
    }
  })],
  markdown: {
    shikiConfig: markdownOptions.shikiConfig,
    processor: unified({
      remarkPlugins: markdownOptions.remarkPlugins,
      rehypePlugins: markdownOptions.rehypePlugins,
    }),
  },
})
