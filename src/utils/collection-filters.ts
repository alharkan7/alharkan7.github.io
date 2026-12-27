// Filters and paging for the collection pages. The server does the work; this only asks for the new page.
// Without it the forms and links still load full pages.
import { navigate } from "astro:transitions/client";

const formSelector = "form[data-collection-form]";
let typing: ReturnType<typeof setTimeout> | undefined;
let request: AbortController | undefined;
let keepPlace = false;

function urlFor(form: HTMLFormElement, keepPage: boolean) {
  const url = new URL(form.action);
  for (const field of Array.from(form.elements) as (HTMLInputElement | HTMLSelectElement)[]) {
    if (!field.name || !field.value || field.value === field.dataset.default) continue;
    if (field.name === "page" && (!keepPage || field.value === "1")) continue;
    url.searchParams.set(field.name, field.value);
  }
  return url;
}

// Typing swaps only the results, so the search box keeps focus.
async function search(form: HTMLFormElement) {
  const url = urlFor(form, false);
  request?.abort();
  request = new AbortController();
  try {
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) throw new Error("Search failed");
    const next = new DOMParser().parseFromString(await response.text(), "text/html").querySelector("[data-results]");
    const current = document.querySelector("[data-results]");
    if (!next || !current) throw new Error("Results missing");
    current.replaceWith(document.adoptNode(next));
    history.replaceState(history.state, "", url);
    document.dispatchEvent(new Event("collection:updated"));
  } catch (error) {
    if ((error as Error).name !== "AbortError") window.location.assign(url);
  }
}

document.addEventListener("input", (event) => {
  const input = event.target as HTMLInputElement;
  if (input.type !== "search" || !input.form?.matches(formSelector)) return;
  clearTimeout(typing);
  typing = setTimeout(() => search(input.form!), 300);
});

document.addEventListener("change", (event) => {
  const select = event.target as HTMLSelectElement;
  if (select.tagName !== "SELECT" || !select.form?.matches(formSelector)) return;
  keepPlace = true;
  navigate(urlFor(select.form, select.name === "page").href);
});

// Capture runs before the router's own form handling.
document.addEventListener("submit", (event) => {
  const form = event.target as HTMLFormElement;
  if (!form.matches(formSelector)) return;
  event.preventDefault();
  clearTimeout(typing);
  search(form);
}, true);

// The router follows these links. Remember to stay at the list instead of jumping to the top.
document.addEventListener("click", (event) => {
  if ((event.target as Element).closest("[data-results] a[data-stay]")) keepPlace = true;
}, true);

document.addEventListener("astro:before-swap", () => {
  clearTimeout(typing);
  request?.abort();
});

document.addEventListener("astro:page-load", () => {
  if (keepPlace) document.querySelector(formSelector)?.scrollIntoView();
  keepPlace = false;
});
