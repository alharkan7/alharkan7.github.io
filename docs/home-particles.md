# Homepage Data Stories particles

The Data Stories carousel is driven by `src/content/featured.ts`. Each featured
project has a required `particle` configuration with a caption and its own
geometry generator. No featured HTML page needs to contain animation code.

- `src/content/featured.ts`: title, URL, cover, particle caption and generator.
  Add `particle.showOnHome: true` to include a project in both the homepage
  carousel and the cover-image list. Both use the same ordering
  (`particle.order`, then featured project order for unranked entries).
- `src/content/visual-particles.ts`: pure, topic-specific geometry functions and
  shared helpers. Each returns exactly `PARTICLE_COUNT` (2,200) dots.
- `src/components/home/VisualPages.astro`: creates captions and links from the
  same curated collection (`homeVisualProjects`) as the cover-image quick links.
  The first four links appear initially; the remaining selected links are
  available under Show more.
- `src/components/home/particles.ts`: the shared canvas renderer and morphing,
  playback, pointer and accessibility behavior. It resolves scenes by URL.
- `public/assets/home-dots.json`: the original galaxy, SPPG map and timeline
  source data. These existing shapes remain unchanged. The renderer only fetches
  this asset if a selected scene has `particle.requiresData: true`.

## Add a featured data story

1. Define a custom pure geometry function in `src/content/visual-particles.ts`.
   Use existing geometry helpers if useful, or write any custom algorithm that
   returns normalized dots. No animation timing code is needed.
2. Add the featured entry to `src/content/featured.ts` and reference the new
   function in its required `particle` field:

   ```ts
   particle: {
     build: shapes.myCustomShape,
     about: "Illustrative description of the project topic.",
   },
   ```

3. To show this project on the homepage, set `particle.showOnHome: true` and
   optionally set `particle.order`. It then appears in both the carousel and
   the cover-image list. Leave the flag unset/false to keep the project on
   the full Data Stories collection (/data) without adding to the homepage.
   Set `particle.title` to override the carousel caption title.

The current selection is the existing eight homepage cover links (including
the four under Show more). All other custom shapes remain available for
future curation. Aim for a compact selection rather than showing the entire
catalogue; there is no hardcoded cap.

A geometry function outputs `[x, y, tone]` tuples, centered at (0, 0).
Aim for x within ±0.5 and y within ±0.32 for new scenes. Tones are integer
indices into the shared eight-color palette. Use seeded randomness for
consistent results. All scenes must have the same dot count so they can morph
smoothly. Set `requiresData: true` if a generator needs the existing
dot-data asset; standalone geometry receives empty source arrays.
For new data-backed visualizations, supply your own normalized coordinates
through a generator rather than simulating measured results. Illustrative
scenes must be described as illustrative, not factual charts.

The original four shapes use their existing coordinates/procedural logic.
The additional 17 scenes are custom thematic illustrations rather than a
reproduction of the underlying research datasets.

Run the geometry and registration checks with Node 24: `node --test scripts/test-home-particles.mjs`.
