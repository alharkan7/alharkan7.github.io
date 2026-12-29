/** Paths that ask visitors to sign in, from a comma-separated setting. */
export const parseProtectedRoutes = (value) =>
  (value ?? "").split(",").map((route) => route.trim().replace(/(.)\/$/, "$1")).filter(Boolean);

/** Whether a path, without a trailing slash, is one of these routes or sits below one. */
export const isUnderRoute = (path, routes) =>
  routes.some((route) => path === route || path.startsWith(`${route}/`));
