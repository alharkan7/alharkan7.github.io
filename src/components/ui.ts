/** Behaviour shared by every page: the theme button, menus, and anything that slides open. */

export function setOpen(trigger: HTMLElement, open: boolean) {
  const panel = document.getElementById(trigger.getAttribute("aria-controls") ?? trigger.dataset.cover ?? "");
  panel?.classList.toggle("is-open", open);
  trigger.setAttribute("aria-expanded", String(open));
}

function closeMenus(except?: Node, refocus = false) {
  document.querySelectorAll<HTMLDetailsElement>("details[data-menu][open]").forEach((menu) => {
    if (except && menu.contains(except)) return;
    menu.open = false;
    if (refocus) menu.querySelector("summary")?.focus();
  });
}

document.addEventListener("pointerdown", (event) => closeMenus(event.target as Node));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenus(undefined, true);
});

// Lines an opened menu up with its link, inside the window. The toggle event doesn't bubble, so listen while it goes down.
document.addEventListener("toggle", (event) => {
  const menu = event.target as HTMLDetailsElement;
  const popover = menu.matches("details[data-menu][open]") && menu.querySelector<HTMLElement>(".ui-popover");
  if (!popover) return;
  closeMenus(menu);
  popover.style.translate = "";
  const { left, width } = popover.getBoundingClientRect();
  // In the phone's footer the menu isn't placed by its link, see styles/ui.css.
  const start = getComputedStyle(menu).position === "static" ? menu.getBoundingClientRect().left - 14 : left;
  const edge = document.documentElement.clientWidth - 12;
  popover.style.translate = `${Math.max(12, Math.min(start, edge - width)) - left}px`;
}, true);

document.addEventListener("click", (event) => {
  const target = event.target as Element;

  if (target.closest("[data-theme-toggle]")) {
    const dark = document.documentElement.classList.contains("theme-dark");
    localStorage.setItem("theme", dark ? "light" : "dark");
    (window as unknown as { applyTheme(): void }).applyTheme(); // in BaseHead.astro
    return;
  }

  const button = target.closest<HTMLElement>(".ui button[aria-controls]");
  if (!button) return;
  const open = button.getAttribute("aria-expanded") !== "true";
  const { group, less } = button.dataset;
  if (open && group) {
    document.querySelectorAll<HTMLElement>(`[data-group="${group}"][aria-expanded="true"]`).forEach((other) => setOpen(other, false));
  }
  setOpen(button, open);
  if (less) {
    button.dataset.more ??= button.textContent ?? "";
    button.textContent = open ? less : button.dataset.more;
  }
});
