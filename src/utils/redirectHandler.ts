import redirectData from '../../vercel.json';

interface Redirect {
  source: string;
  destination: string;
  permanent: boolean;
}

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

// Keep this helper independent of astro.config.mjs: importing that file
// from a page would pull build-time integrations into the server bundle.
export function findRedirect(slug: string | undefined): Redirect | undefined {
  if (!slug) return undefined;

  const normalizedSlug = normalizePath(slug);
  return redirectData.redirects.find(
    redirect => normalizePath(redirect.source) === normalizedSlug
  );
}

export function getAllRedirects(): Record<string, string> {
  return Object.fromEntries(
    redirectData.redirects.map(redirect => [redirect.source, redirect.destination])
  );
}
