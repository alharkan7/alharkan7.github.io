# Homepage visual particles

The Visual Pages carousel is driven by `src/content/featured.ts`. Each featured
project has a required `particle` configuration with a caption and its own
geometry generator. No featured HTML page needs to contain animation code.

- `src/content/featured.ts`: title, URL, cover, particle caption and generator.
  The optional `particle.order` pins scenes ahead of the rest of the list;
  the remaining scenes follow the featured project order.
- `src/content/visual-particles.ts`: pure, topic-specific geometry functions and
  shared helpers. Each returns exactly `PARTICLE_COUNT` (2,200) dots.
- `src/components/home/VisualPages.astro`: creates captions and links from the
  same featured collection. The existing curated cover-image quick links are
  separate from the slideshow.
- `src/components/home/particles.ts`: the shared canvas renderer and morphing,
  playback, pointer and accessibility behavior. It resolves scenes by URL.
- `public/assets/home-dots.json`: the original galaxy, SPPG map and timeline
  source data. These existing shapes remain unchanged.

## Add a featured visual page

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

3. The title/link/caption and particle scene appear in the homepage carousel
   automatically. Set `particle.title` to override its caption title, or
   `particle.order` to pin it earlier in the sequence.

A geometry function outputs `[x, y, tone]` tuples, centered at (0, 0).
Aim for x within ±0.5 and y within ±0.32 for new scenes. Tones are integer
indices into the shared eight-color palette. Use seeded randomness for
consistent results. All scenes must have the same dot count so they can morph
smoothly. Generators receive the existing dot-data asset if they need it.
For new data-backed visualizations, supply your own normalized coordinates
through a generator rather than simulating measured results. Illustrative
scenes must be described as illustrative, not factual charts.

The original four shapes use their existing coordinates/procedural logic.
The additional 17 scenes are custom thematic illustrations rather than a
reproduction of the underlying research datasets.

Run the geometry and registration checks with Node 24: `node --test scripts/test-home-particles.mjs`.
