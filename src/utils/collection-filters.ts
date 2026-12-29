// Filters and paging for the collection pages. The server does the work; this only asks for the new page.
// Without it the links still load full pages.
import { navigate } from "astro:transitions/client";

const formSelector = "form[data-collection-form]";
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

document.addEventListener("change", (event) => {
  const select = event.target as HTMLSelectElement;
  if (select.tagName !== "SELECT" || !select.form?.matches(formSelector)) return;
  keepPlace = true;
  navigate(urlFor(select.form, select.name === "page").href);
});

// The router follows these links. Remember to stay at the list instead of jumping to the top.
document.addEventListener("click", (event) => {
  if ((event.target as Element).closest("[data-results] a[data-stay]")) keepPlace = true;
}, true);

document.addEventListener("astro:page-load", () => {
  if (keepPlace) document.querySelector(formSelector)?.scrollIntoView();
  keepPlace = false;
});
