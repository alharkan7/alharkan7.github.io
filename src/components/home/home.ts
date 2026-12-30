import { setOpen } from "../ui";
import { startParticles } from "./particles";

const touchLayout = "(hover: none), (max-width: 760px)";

function startHome(home: HTMLElement, signal: AbortSignal) {
  const product = home.querySelector<HTMLElement>(".home-intro-product");
  if (product) {
    const resetTooltip = () => delete product.dataset.tooltipDismissed;
    product.addEventListener("pointerenter", resetTooltip, { signal });
    product.addEventListener("focusin", resetTooltip, { signal });
    document.addEventListener("keydown", ({ key }) => {
      if (key === "Escape" && product.matches(":hover, :has(> a:focus-visible)")) {
        product.dataset.tooltipDismissed = "";
      }
    }, { signal });
  }

  // Without hover there is no preview, so the first tap slides the cover open instead.
  const covers = home.querySelectorAll<HTMLElement>("[data-cover]");
  covers.forEach((row) =>
    row.addEventListener("click", (event) => {
      if (!matchMedia(touchLayout).matches) return;
      event.preventDefault();
      const open = row.getAttribute("aria-expanded") !== "true";
      covers.forEach((other) => setOpen(other, other === row && open));
    }, { signal }),
  );

  // Keep the bio's chevron at the end of whatever text is showing. Listens on window to run after ui.ts, which opens the text.
  const moreBio = home.querySelector<HTMLElement>(".home-more-bio");
  const intro = moreBio?.parentElement;
  window.addEventListener("click", ({ target }) => {
    if (!moreBio?.contains(target as Node)) return;
    const open = moreBio.getAttribute("aria-expanded") === "true";
    const focused = document.activeElement === moreBio;
    (open ? home.querySelector("#more-bio p:last-child") : intro)?.append(moreBio);
    if (focused) moreBio.focus({ preventScroll: true });
  }, { signal });
  // While closed, the whole text opens it. Once open, only the chevron closes it, so the text stays easy to select.
  intro?.addEventListener("click", ({ target }) => {
    if (!moreBio || moreBio.contains(target as Node) || moreBio.getAttribute("aria-expanded") === "true") return;
    if (getSelection()?.isCollapsed === false) return;
    moreBio.click();
  }, { signal });

  const form = home.querySelector<HTMLFormElement>("[data-library-form]");
  const query = form?.querySelector<HTMLInputElement>('input[type="search"]');
  form?.addEventListener("change", () => {
    if (!query) return;
    const ask = new FormData(form).get("mode") === "ask";
    query.placeholder = ask ? "Ask about the collection…" : "Search the library…";
    query.maxLength = ask ? 800 : 160;
    query.setAttribute("aria-label", ask ? "Ask the library" : "Search the library");
    form.querySelector('button[type="submit"]')?.setAttribute("aria-label", ask ? "Ask" : "Search");
  }, { signal });
  form?.addEventListener("formdata", ({ formData }) => {
    // Leave the defaults out of the address: plain search, across every collection.
    if (!formData.get("mode")) formData.delete("mode");
    if (formData.getAll("type").length === form.querySelectorAll('[name="type"]').length) formData.delete("type");
  }, { signal });

  const visuals = home.querySelector<HTMLElement>("#data");
  if (visuals) startParticles(visuals, signal);
}

let page: AbortController | undefined;

document.addEventListener("astro:page-load", () => {
  page?.abort();
  const home = document.querySelector<HTMLElement>(".home");
  if (!home) return;
  page = new AbortController();
  startHome(home, page.signal);
});
document.addEventListener("astro:before-swap", () => page?.abort());
