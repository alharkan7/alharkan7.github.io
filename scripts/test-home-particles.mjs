import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { featuredProjects, homeVisualProjects } from "../src/content/featured.ts";
import { PARTICLE_COUNT, TONES } from "../src/content/visual-particles.ts";

const data = JSON.parse(readFileSync(new URL("../public/assets/home-dots.json", import.meta.url), "utf8"));
const originalUrls = ["/youtube-galaxy", "/sebaran-sppg", "/bahasa-nusantara", "/vast-timeline"];

test("homepage selection contains only opted-in projects in configured order", () => {
  const orders = homeVisualProjects.map((p) => p.particle.order ?? Number.MAX_SAFE_INTEGER);
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
  assert.deepEqual(new Set(homeVisualProjects), new Set(featuredProjects.filter((p) => p.particle.showOnHome)));
  assert.equal(new Set(featuredProjects.map((p) => p.url)).size, featuredProjects.length);
  assert.equal(new Set(featuredProjects.map((p) => p.particle.build)).size, featuredProjects.length);
});

test("every scene is deterministic and has the same valid particle count", () => {
  const geometries = new Set();
  for (const { url, particle } of featuredProjects) {
    assert.ok(particle.about.trim(), url);
    const source = particle.requiresData ? data : { galaxy: [], map: [], periods: [] };
    const dots = particle.build(source);
    assert.equal(dots.length, PARTICLE_COUNT, url);
    assert.deepEqual(dots, particle.build(source), url);
    for (const [x, y, tone] of dots) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), url);
      assert.ok(Number.isInteger(tone) && tone >= 0 && tone < TONES.length, url);
      if (!originalUrls.includes(url)) {
        assert.ok(Math.abs(x) <= 0.51 && Math.abs(y) <= 0.33, url);
      }
    }
    geometries.add(JSON.stringify(dots));
  }
  assert.equal(geometries.size, featuredProjects.length);
});

test("the original data-backed galaxy and map still use their existing coordinates", () => {
  assert.deepEqual(featuredProjects.find((p) => p.url === originalUrls[0]).particle.build(data),
    data.galaxy.map(([x, y, tone]) => [x / 1600, y / 1600, tone]));
  assert.deepEqual(featuredProjects.find((p) => p.url === originalUrls[1]).particle.build(data),
    data.map.map(([x, y, size]) => [x / 1000, y / 1000, [3, 0, 1, 2][size]]));
});

test("canvas renderer follows caption URLs and advances across selected scenes and loads data only when needed", async () => {
  // Minimal DOM/canvas stubs exercise the existing renderer, not visual appearance.
  const { startParticles } = await import("../src/components/home/particles.ts");
  const cleanup = [];
  const install = (key, value) => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    cleanup.push(() => descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key]);
  };
  const handlers = new Map();
  const button = (step) => ({
    dataset: { step },
    addEventListener: (_, fn) => handlers.set(step, fn),
    setAttribute() {},
    classList: { toggle() {} },
  });
  const play = button("play");
  let arcCount = 0;
  let label = "";
  const canvas = {
    clientWidth: 900, clientHeight: 400,
    width: 900, height: 400,
    getContext: () => ({
      clearRect() { arcCount = 0; }, beginPath() {}, arc(x, y) {
        assert.ok(Number.isFinite(x) && Number.isFinite(y));
        arcCount++;
      }, fill() {},
    }),
    setAttribute: (_, value) => { label = value; },
    addEventListener() {},
  };
  // Deliberately reverse the DOM order to verify URL-based lookup, not index coupling.
  const ordered = [...homeVisualProjects].reverse();
  if (!ordered.length) return;
  const captions = ordered.map((p, i) => ({
    dataset: { scene: p.url },
    active: i === 0,
    querySelector: () => ({ textContent: p.particle.about }),
    toggleAttribute(_, value) { this.active = value; },
  }));
  const section = {
    querySelector: (selector) => selector === "canvas" ? canvas : play,
    querySelectorAll: (selector) => selector === "[data-scene]" ? captions : [button("-1"), button("1")],
  };
  let frame;
  let onSeen;
  const controller = new AbortController();
  try {
    install("devicePixelRatio", 1);
    install("matchMedia", () => ({ matches: true }));
    install("requestAnimationFrame", (fn) => { frame = fn; return 1; });
    install("cancelAnimationFrame", () => { frame = undefined; });
    install("IntersectionObserver", class {
      constructor(callback) { onSeen = callback; }
      observe() {}
      disconnect() {}
    });
    install("ResizeObserver", class { observe() {} disconnect() {} });
    let fetches = 0;
    install("fetch", async () => {
      fetches++;
      return { ok: true, json: async () => data };
    });
    startParticles(section, controller.signal);
    onSeen([{ isIntersecting: true }]);
    await new Promise((resolve) => setImmediate(resolve));
    const draw = () => {
      assert.ok(frame);
      const fn = frame;
      frame = undefined;
      fn(performance.now());
      assert.equal(arcCount, PARTICLE_COUNT);
    };
    draw();
    for (let i = 1; i <= ordered.length; i++) {
      handlers.get("1")();
      draw();
      const index = i % ordered.length;
      assert.equal(label, ordered[index].particle.about);
      assert.equal(captions.findIndex((caption) => caption.active), index);
    }
    handlers.get("-1")();
    draw();
    assert.equal(label, ordered.at(-1).particle.about);
    assert.equal(fetches, Number(ordered.some((p) => p.particle.requiresData)));
  } finally {
    controller.abort();
    cleanup.reverse().forEach((restore) => restore());
  }
});
