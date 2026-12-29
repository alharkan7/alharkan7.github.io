/** getStaticPaths for the numbered pages after the first, which has its own address. */
export const laterPages = (items: number, pageSize: number) =>
  Array.from({ length: Math.max(0, Math.ceil(items / pageSize) - 1) }, (_, index) => ({ params: { page: String(index + 2) } }));
