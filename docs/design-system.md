# Design system

How raihankalla.id looks and behaves since the redesign of December 2026 (PR #31 onwards). Read it before you build or restyle a page, here or in another project.

- **Reference page:** the landing page, `/`. When this document doesn't settle something, match that page.
- **Source of truth:** `src/styles/global.css` (colours, font, widths, article text) and `src/styles/ui.css` (shared pieces). If they disagree with this document, the code is right and this document needs an update.
- **Not a reference:** `docs/design-demo/` holds four early experiments. The scroll stories and the pages in `src/featured/` have designs of their own.

To use the design in a Next.js, Tailwind and shadcn/ui project, read sections 1 to 6, then [section 8](#8-using-it-in-another-project).

## 1. Principles

1. **Content first.** One narrow column, plenty of space, few boxes. Text sits on the page, not in a card.
2. **Ink on paper.** The interface is near-black on warm off-white. Colour comes from content: covers, charts, photos.
3. **Two weights of attention.** `--ink` for what matters, `--mute` for the rest. Use that before size, weight or colour.
4. **Quiet until used.** Links and icons are muted and turn to ink on hover. Only the main action and the active choice are filled.
5. **Show less, let people open more.** Long lists and details slide open in place.
6. **Light and dark are equals.** Every colour is a token, so both themes work without extra rules.

## 2. Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#fdfdfc` | `#111110` | Page background, and text on ink |
| `--band` | `#e8eef3` | `#262e36` | Middle of a soft background band |
| `--ink` | `#1b1b19` | `#ededea` | Main text, filled buttons, active choices |
| `--mute` | `#6a6a65` | `#a0a09a` | Secondary text, icons, placeholders |
| `--line` | `#e6e6e2` | `#2b2b29` | Borders and dividers, never text |
| `--pop` | `#ffffff` | `#1a1a18` | Raised surfaces: fields, cards, menus |
| `--primary-color` | `#3f6d97` | `#6f9fcb` | Text selection and small accents in articles. Not for buttons |
| Error text | `#b42318` | `#f1998e` | Messages only. Set in `SignIn.astro`, not yet a token |

Inside a band, `--mute` is `#57626b` in light mode. In dark mode, bands change three tokens: `--mute` `#aeb8c0`, `--line` `#434d57`, `--pop` `#35404a`.

- All text pairs above reach at least 5:1 contrast. Check any new pair, and keep it above 4.5:1.
- Don't write hex colours in components. For a tint, mix a token: `color-mix(in srgb, var(--ink) 5%, transparent)`.
- Dark mode is the class `theme-dark` on `<html>`. The site opens light unless the visitor chose dark.

## 3. Type

**Hanken Grotesk** everywhere, with `system-ui, sans-serif` behind it. Weights: 400 for text, 500 for emphasis and actions, 600 for headings. No serif, no uppercase labels, no 700 in the interface.

| Role | Size | Weight | Line height | Letter spacing |
|---|---|---|---|---|
| Post title | `clamp(30px, 4.4vw, 42px)` | 600 | 1.16 | -0.03em |
| Page or section title, `.ui-title` | `clamp(28px, 3vw, 34px)` | 600 | 1.2 | -0.026em |
| Introduction, `.ui-lead` | `clamp(23px, 2.5vw, 28px)` | 400, name 500 | 1.36 | -0.018em |
| Smaller section title | 22px | 600 | 1.2 | -0.026em |
| Article text, `.content` | 17px | 400 | 1.7 | normal |
| Interface text | 16px | 400 | 1.6 | normal |
| Secondary controls | 15px | 400 or 500 | 1.6 | normal |
| Dates, captions, footer | 13px to 14px | 400 | 1.5 | normal |

- Titles are sentence case and short. Text columns stop at about `58ch`.
- Dates and other numbers that line up use `font-variant-numeric: tabular-nums`.
- Fields use at least 16px, or iPhones zoom in when they are tapped.

## 4. Layout and space

| What | Width |
|---|---|
| Header, footer and every page: `.ui-col`, `.post-column`, `.container` | 800px of content, with 24px side margins (`--page-width`) |
| Article text inside the wider column | 640px (`--text-width`). Pictures, code and tables take the full width |
| Search box | 560px |
| Sign-in form | 360px |
| Largest page | 1400px |

The header and the footer have the width of every page, the bookshelf and the Library results included. Change a width only through these tokens in `global.css`, so the header, the footer and the pages stay in step.

- **Alignment:** pages are left-aligned. Center only a single task with nothing beside it, such as Library search or sign-in.
- **Space:** titles sit 20px above their content, a section starts 64px or more after the last, and the footer 88px to 136px after the page. Prefer more space to a divider.
- **Bands:** a section can sit on a soft band that fades in from the page colour and out again (`.ui-band`). It has no hard edge. Use it to separate long sections, and never put two next to each other.

### Shape

| Shape | Radius |
|---|---|
| Buttons, fields, chips, selects | `99px` (pill) |
| Cards, menus, prompt box | `14px` |
| Pictures and covers | `10px` |
| Icon buttons on ink, photos of people | `50%` |

Surfaces have a 1px `--line` border and no shadow. Only things that float get one: `0 16px 32px -20px #0006`.

## 5. Components

Classes in `ui.css` only work inside an element with the class `ui`, which also clears the article text styles.

| Piece | Class or component | Notes |
|---|---|---|
| Main button | `.ui-button` | Ink pill, 48px high. One per view |
| Quiet link or button | `.ui-quiet` | Muted, ink on hover. The default for most actions |
| Text link with icon | `.ui-link` | Weight 500. An arrow follows the text, or comes first for "back" |
| Icon button | `.ui-icon-button` | 44px square, 18px icon, needs an `aria-label` |
| Field | `.ui-field` | White pill, 48px. The border darkens on focus |
| Search in a list | `SearchField.astro`, `.ui-search` | 44px, icon inside |
| Filters | `.ui-filters`, `.ui-select`, `.ui-toggle` | One wrapping row above the list |
| List row | `.ui-list`, `.ui-row` | Hovering one row mutes the others |
| Posts | `PostRows.astro` | Title, date, two lines of description |
| Card | `.ui-grid`, `.ui-card` | For mixed items in a grid. Whole card in `--pop`, 18px padding |
| Picture with title | `.ui-tile` | The title sits below, not on the picture |
| Slide open | `.ui-slide` | A button with `aria-controls` opens it. `ui.ts` does the rest |
| Menu | `<details class="ui-menu" data-menu>` with `.ui-popover` | Closes on Escape and outside clicks |
| Show more, all items | `.ui-more` | Row of quiet links under a list |
| Pages | `.ui-pages` | "Newer", "2 of 6", "Older" |
| Sign-in | `SignIn.astro` | Google first, email behind a toggle |

**Active choice:** filled with `--ink`, text in `--bg`. This is the same for chips and segmented switches. Choosing an active filter again turns it off. In the header's navigation, the current section is in ink at weight 500, because ink alone reads as barely bolder than the muted links. A link stays current on the pages inside its section: every collection under Library, and every post category, search, threads and reels under Blog.

**Icons:** Lucide, outlined, 14px to 20px, in the colour of the text beside them. Brand icons are only for links to that brand. Don't put icons on titles.

## 6. Behaviour

- **Motion:** colour changes take 0.2s, and things that open take 0.45s with `cubic-bezier(0.3, 0, 0.1, 1)`. Motion shows what changed. The one decorative animation is the particle scene on the landing page (`docs/home-particles.md`). Motion stops under `prefers-reduced-motion`.
- **Touch:** targets are at least 44px high, even when they look smaller. Nothing depends on hover alone.
- **Phones, 640px and below:** the header stays at the top as one row, and its links scroll sideways and fade at the edges. There is no hamburger menu. Pages must work at 320px without sideways scrolling.
- **Focus:** a 2px `--ink` outline, 3px away. Fields darken their border instead.
- **Waiting:** say what is happening in muted text ("Searching the Library…") or put a spinner in the button that was pressed. No full-page spinners.
- **Nothing found, or an error:** say so in one line and offer the next step.
- **Words:** short and plain, in the first person where it fits ("things I've saved, watched, and read"). Labels say what happens: "Search posts", not "Submit".

### Avoid

- A card around a whole page or form, or cards inside cards
- Gradients on text or buttons, glows, glass effects, dotted backgrounds
- Coloured buttons, or a different accent per section
- Badges and small uppercase labels above titles
- Centered body text

## 7. Adding a page here

```astro
---
import BaseLayout from "../layouts/BaseLayout.astro";
import { Icon } from "astro-icon/components";
---

<BaseLayout title="Talks" description="Talks by al Harkan" permalink="/talks" current="talks">
  <div class="ui post-column">
    <h1 class="ui-title">Talks</h1>
    <p class="ui-about">Recordings and slides.</p>
    <div class="ui-list">
      <a class="ui-row" href="/talks/first"><span>A first talk</span><time datetime="2026-12-01">Dec 2026</time></a>
    </div>
    <a class="ui-link" href="/blog">Read the blog<Icon name="lucide:arrow-right" width={16} height={16} aria-hidden="true" /></a>
  </div>
</BaseLayout>
```

`BaseLayout` brings the header, footer, theme and share image. Use the shared classes first. Put styles for one page in that page, and move them to `ui.css` once a second page needs them.

Before you finish, check:

- [ ] Light and dark, by the button in the header
- [ ] 320px, 375px and a wide window, with no sideways scrolling
- [ ] Keyboard only: the focus is visible and the order makes sense
- [ ] Only tokens for colour, and only the sizes above
- [ ] Loading, empty and error states
- [ ] `pnpm build`

## 8. Using it in another project

Take the tokens, type, shapes and rules. Don't copy `ui.css` into a Tailwind project: it was written for this site's markup.

This maps the design onto shadcn/ui's variables, for a Tailwind 3 project that wraps them in `hsl()`. The values are the hex colours above, converted.

```css
:root {
  --background: 60 20% 99%;
  --foreground: 60 3.8% 10.2%;
  --card: 0 0% 100%;
  --card-foreground: 60 3.8% 10.2%;
  --popover: 0 0% 100%;
  --popover-foreground: 60 3.8% 10.2%;
  --primary: 60 3.8% 10.2%;
  --primary-foreground: 60 20% 99%;
  --secondary: 120 4.8% 95.9%;
  --secondary-foreground: 60 3.8% 10.2%;
  --muted: 120 4.8% 95.9%;
  --muted-foreground: 60 2.4% 40.6%;
  --accent: 120 4.8% 95.9%;
  --accent-foreground: 60 3.8% 10.2%;
  --destructive: 4.2 76.5% 40%;
  --destructive-foreground: 60 20% 99%;
  --border: 60 7.4% 89.4%;
  --input: 60 7.4% 89.4%;
  --ring: 60 3.8% 10.2%;
  --band: 207.3 31.4% 93.1%;
  --radius: 0.875rem;
}

.dark {
  --background: 60 3% 6.5%;
  --foreground: 60 7.7% 92.4%;
  --card: 60 4% 9.8%;
  --card-foreground: 60 7.7% 92.4%;
  --popover: 60 4% 9.8%;
  --popover-foreground: 60 7.7% 92.4%;
  --primary: 60 7.7% 92.4%;
  --primary-foreground: 60 3% 6.5%;
  --secondary: 60 2.4% 16.5%;
  --secondary-foreground: 60 7.7% 92.4%;
  --muted: 60 2.4% 16.5%;
  --muted-foreground: 60 3.1% 61.6%;
  --accent: 60 2.4% 16.5%;
  --accent-foreground: 60 7.7% 92.4%;
  --destructive: 6.7 78% 75.1%;
  --destructive-foreground: 60 3% 6.5%;
  --border: 60 2.4% 16.5%;
  --input: 60 2.4% 16.5%;
  --ring: 60 7.7% 92.4%;
  --band: 210 17.4% 18%;
}
```

In shadcn, `accent` means the hover tint of menus and quiet buttons. It is not this design's blue.

| Here | There |
|---|---|
| Hanken Grotesk from Google Fonts | `Hanken_Grotesk` from `next/font/google`, set as `fontFamily.sans` |
| `.theme-dark` | `.dark` |
| `--band` | Add `band: "hsl(var(--band) / <alpha-value>)"` to the Tailwind colours |
| `.ui-button`, `.ui-field` | `Button` and `Input` with `rounded-full`, 44px to 48px high, and `text-base` in fields |
| `.ui-quiet` | A `Button` variant: `text-muted-foreground hover:text-foreground`, no background |
| `.ui-card` | `Card` with `rounded-lg` (14px), `border`, no shadow |
| `.ui-title` | `text-[clamp(28px,3vw,34px)] font-semibold leading-tight tracking-[-0.026em]` |

### Where apps differ from pages

The design was made for reading. For tools such as editors and canvases:

- **Keep:** colours, font, radii, focus, quiet controls, and one filled main action.
- **Adapt:** use the full window for the workspace, and the 640px column for the start page and settings. In dense toolbars on a desktop, controls can be 32px to 36px high. Keep 44px on touch screens.
- **Composers with several lines** can't be pills. Use `--pop`, a `--line` border and a 14px to 24px radius.
- **Colour that carries meaning,** in charts, nodes and highlights, belongs to the content and stays.

These are suggestions, not something this site has tried yet.
