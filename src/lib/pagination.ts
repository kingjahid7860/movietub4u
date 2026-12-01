export const CATALOG_PAGE_SIZE = 10;

export function paginateItems<T>(items: readonly T[], requestedPage: number) {
  const totalPages = Math.ceil(items.length / CATALOG_PAGE_SIZE);
  const safeRequest = Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1;
  const page = Math.min(Math.max(safeRequest, 1), Math.max(totalPages, 1));
  const start = (page - 1) * CATALOG_PAGE_SIZE;

  return {
    items: items.slice(start, start + CATALOG_PAGE_SIZE),
    page,
    totalPages,
  };
}