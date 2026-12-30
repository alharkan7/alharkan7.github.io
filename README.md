# raihankalla.id

Source code for [raihankalla.id](https://www.raihankalla.id), the personal website of Al Harkan, a researcher, lecturer, and founder of [Beeblio](https://beeblio.org), an open-source AI research workspace.

The site brings together writing on media, technology, and society; interactive data stories; academic research; independent software projects; and a curated library of online resources.

Built with [Astro](https://astro.build) and deployed on [Vercel](https://vercel.com).

## Explore the Website

| Section | Description |
| --- | --- |
| [Home](https://www.raihankalla.id/) | Introduction, featured Data Stories, blog posts, apps, library, and research |
| [Blog](https://www.raihankalla.id/blog) | Essays, notes, and articles |
| [Data Stories](https://www.raihankalla.id/data) | Interactive visualizations, data analysis, animated web features, and scrollytelling |
| [Research](https://www.raihankalla.id/#research) | Research projects and academic publications, with a [Google Scholar profile](https://scholar.google.co.id/citations?user=ii38bVsAAAAJ&hl=en) |
| [Library](https://www.raihankalla.id/library) | Curated resources, searchable across collections |
| [Apps](https://apps.raihankalla.id) | Independent tools and projects, including Beeblio, Papermap, Outliner, and Inztagram |
| [Search](https://www.raihankalla.id/search) | Search blog posts and Data Stories |
| [Contact](https://www.raihankalla.id/contact) | Contact information and social profiles |

Other content includes [theories](https://www.raihankalla.id/theories), [stories](https://www.raihankalla.id/stories), [threads](https://www.raihankalla.id/threads), and [reels](https://www.raihankalla.id/reels).

### Library Collections

- [Videos](https://www.raihankalla.id/videos): curated YouTube videos.
- [Bookmarks](https://www.raihankalla.id/bookmarks): saved web resources.
- [Repositories](https://www.raihankalla.id/stars): starred GitHub projects.
- [Readings](https://www.raihankalla.id/readings): saved reading-list articles.
- [Tweets](https://www.raihankalla.id/tweets): saved posts from X.
- [Books](https://www.raihankalla.id/books): book catalog; access to underlying files may be restricted.

The Library uses PostgreSQL-backed keyword search. When Cloudflare AI Search is configured, it also supports semantic search and an Ask mode with source citations. The [collection update workflow](.github/workflows/update_curated_db.yml) handles scheduled imports, enrichment, and search synchronization. Other sources can be imported through their respective tools.

See [Library Search](docs/library-search.md) for architecture and configuration details.

## Technology Stack

| Area | Tools |
| --- | --- |
| Site framework | Astro, Markdown, MDX |
| Interactive UI | React and Svelte islands |
| Styling | Tailwind CSS, shared CSS, Hanken Grotesk, light and dark themes |
| Data visualization | D3.js, custom JavaScript and standalone HTML |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Library search | PostgreSQL and optional Cloudflare AI Search |
| Deployment | Vercel, Astro server output with prerendered public pages |
| Automation | GitHub Actions |

## Local Development

Requirements: Node.js 24.x and pnpm (the project pins pnpm 10.26.2 in [package.json](package.json)).

```bash
git clone https://github.com/alharkan7/alharkan7.github.io.git
cd alharkan7.github.io
pnpm install
pnpm dev
```

Open [http://localhost:4321](http://localhost:4321).

```bash
pnpm build    # Build the site and generate legacy redirects
pnpm preview  # Preview the production build
```

### Environment Configuration

Public content can be developed without configuring every external service. For features that depend on authentication, the database, or AI search, create a local `.env` file with the applicable variables below.

| Feature | Environment variables |
| --- | --- |
| Supabase client | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Google sign-in (optional) | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` |
| Configurable sign-in routes | `NEXT_PUBLIC_PROTECTED_ROUTES` |
| Server-side database | `SUPABASE_DB_HOST`, `SUPABASE_DB_PORT`, `SUPABASE_DB_NAME`, `SUPABASE_DB_USER`, `SUPABASE_DB_PASSWORD` |
| AI search (optional) | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_AI_SEARCH_INSTANCE` |

The client also accepts the corresponding Astro `PUBLIC_` aliases (see [Supabase configuration](src/lib/supabase.ts)). Keep database credentials, API tokens, and workflow secrets server-side; never commit them or expose them through public environment variables.

The [database schema](src/database/schema.sql) and the [library search documentation](docs/library-search.md) describe the data and search setup. Scheduled imports have additional configuration in the [GitHub Actions workflow](.github/workflows/update_curated_db.yml).

## Content and Maintenance

| Source | Purpose |
| --- | --- |
| [src/posts/](src/posts) | Blog posts and MDX scrollytelling content |
| [src/featured/](src/featured) | Standalone interactive HTML features |
| [src/content/featured.ts](src/content/featured.ts) | Data Stories catalog, featured apps and research projects, homepage selection |
| [src/content/profile.ts](src/content/profile.ts) | Author profile and social links |
| [src/content/publications.ts](src/content/publications.ts) | Academic publications |
| [src/pages/](src/pages) | Site routes, redirects, and server endpoints |
| [src/components/](src/components) and [src/layouts/](src/layouts) | Reusable UI and page layouts |
| [src/styles/](src/styles) | Shared styling and design tokens |
| [src/scrolly/](src/scrolly) | Scrollytelling configuration, visualization modules, and runtime |
| [src/lib/](src/lib) | Shared content, authentication, and database utilities |
| [scripts/](scripts) | Build, import, and maintenance scripts |
| [docs/](docs) | Technical documentation |

### Adding a Data Story

1. Create a standalone HTML feature in `src/featured/` or an MDX scrollytelling post in `src/posts/scrolly/`.
2. Register the story in [featured.ts](src/content/featured.ts), with its title, URL, description, and featured metadata.
3. Add a topic-specific particle design using [visual-particles.ts](src/content/visual-particles.ts) and the reusable particle renderer, as described in [Home Particles](docs/home-particles.md).
4. Check the story and its listing in the Data Stories catalog.

The homepage takes the first eight Data Stories in the catalog's default Featured order. The list initially displays four, with four more available through Show more; the particle carousel uses the same selection. Particle presets live in the website's shared content configuration, not in the individual HTML pages.

For particle-related changes, run:

```bash
node --test scripts/test-home-particles.mjs
```

### Scrollytelling

The reusable scrollytelling framework separates narrative content from visualization logic:

- MDX posts in `src/posts/scrolly/` declare their layout, configuration ID, and narrative sections.
- Configurations in `src/scrolly/data/` define metadata, hero content, sections, and visualization settings.
- [ScrollyLayout.astro](src/layouts/ScrollyLayout.astro) renders the shared layout.
- [The scrollytelling runtime](src/scrolly/scrolly-runtime.ts) coordinates section transitions and D3 visualizations in `src/scrolly/viz/`.

For authoring instructions, examples, and visualization conventions, see [the scrollytelling guide](docs/scrollytelling.md) and [framework README](src/scrolly/README.md).

## Deployment and Discovery

The repository is configured for Vercel through [astro.config.mjs](astro.config.mjs) and [vercel.json](vercel.json). Astro prerenders public content while supporting on-demand rendering and API endpoints for dynamic features. The collection automation runs separately through GitHub Actions.

Machine-readable discovery endpoints:

- [llms.txt](https://www.raihankalla.id/llms.txt): generated site index for AI systems, including the author profile, research, publications, articles, and Data Stories.
- [RSS feed](https://www.raihankalla.id/rss.xml): blog updates.
- [Sitemap](https://www.raihankalla.id/sitemap-index.xml): website discovery for search engines.

## Further Documentation

- [Design system](docs/design-system.md)
- [Home particle animations](docs/home-particles.md)
- [Scrollytelling guide](docs/scrollytelling.md)
- [Library search](docs/library-search.md)
- [DeepWiki repository overview](https://deepwiki.com/alharkan7/alharkan7.github.io)

## License

The source code is available under the [MIT License](LICENSE).

## Connect

[Website](https://www.raihankalla.id) | [GitHub](https://github.com/alharkan7) | [LinkedIn](https://linkedin.com/in/alharkan) | [Google Scholar](https://scholar.google.co.id/citations?user=ii38bVsAAAAJ&hl=en) | [X](https://x.com/alhrkn) | [Instagram](https://instagram.com/alhrkn)
