// Sliding between bookmark folders. Going deeper moves the list out to the left and in from the right;
// going up does the opposite. The pages themselves load as before.
import type { TransitionBeforePreparationEvent } from "astro:transitions/client";

type Slide = "deeper" | "up";

const panelSelector = "[data-panel]";
const staySelector = "[data-results] a[data-stay][data-depth]";
const classes = { deeper: ["is-leaving-deeper", "is-entering-deeper"], up: ["is-leaving-up", "is-entering-up"] };

let pending: Slide | undefined;
let next: Slide | undefined;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const depthNow = () => Number(document.querySelector("[data-results]")?.getAttribute("data-depth")) || 0;

/** Where a navigation to this address goes: deeper, up, or the same folder (paging). */
function slideFor(href: string, direction?: string): Slide | undefined {
  const link = [...document.querySelectorAll<HTMLAnchorElement>(staySelector)].find((a) => a.href === href);
  if (link) {
    const target = Number(link.dataset.depth);
    return target === depthNow() ? undefined : target > depthNow() ? "deeper" : "up";
  }
  // A folder this page doesn't link to, such as a sibling reached with the browser's back button.
  const to = new URL(href);
  if (!direction || to.pathname !== location.pathname || to.searchParams.get("folder") === new URLSearchParams(location.search).get("folder")) return undefined;
  return direction === "back" ? "up" : "deeper";
}

function play(panel: Element, name: string) {
  return new Promise<void>((resolve) => {
    panel.addEventListener("animationend", () => resolve(), { once: true });
    panel.classList.add(name);
    setTimeout(resolve, 500);
  });
}

function cancel(panel: Element | null) {
  panel?.classList.remove(...classes.deeper, ...classes.up);
  next = undefined;
}

document.addEventListener("click", (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>(staySelector);
  pending = link ? slideFor(link.href) : undefined;
}, true);

document.addEventListener("astro:before-preparation", (event: TransitionBeforePreparationEvent) => {
  const slide = pending ?? slideFor(event.to.href, event.direction);
  pending = undefined;
  if (!slide || reduced()) return;
  const panel = document.querySelector(panelSelector);
  next = slide;
  event.signal.addEventListener("abort", () => cancel(panel), { once: true });
  const load = event.loader;
  event.loader = async () => {
    const leaving = panel ? play(panel, classes[slide][0]) : undefined;
    const loaded = load();
    await Promise.all([loaded, leaving]);
  };
});

document.addEventListener("astro:after-swap", () => {
  const slide = next;
  next = undefined;
  if (!slide) return;
  // While the list slides, the router's own page fade would hide it.
  document.documentElement.dataset.bookmarkSlide = slide;
  const panel = document.querySelector(panelSelector);
  if (panel) play(panel, classes[slide][1]).then(() => delete document.documentElement.dataset.bookmarkSlide);
  else delete document.documentElement.dataset.bookmarkSlide;
});
