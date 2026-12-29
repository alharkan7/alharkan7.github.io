export const scrollBehavior = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";

/** Brings new results or a new answer into view, below the search box they came from. */
export function scrollToResults(section: HTMLElement | null) {
  // On touch screens the keyboard would otherwise stay open and cover them.
  if (matchMedia("(hover: none)").matches) (document.activeElement as HTMLElement | null)?.blur();
  section?.scrollIntoView({ behavior: scrollBehavior() });
}
