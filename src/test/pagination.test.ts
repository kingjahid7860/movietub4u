import { describe, expect, it } from "vitest";
import { CATALOG_PAGE_SIZE, paginateItems } from "@/lib/pagination";

describe("catalog pagination", () => {
  it("shows 10 titles per page and keeps later titles reachable", () => {
    const titles = Array.from({ length: 25 }, (_, index) => index + 1);

    expect(CATALOG_PAGE_SIZE).toBe(10);
    expect(paginateItems(titles, 1).items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(paginateItems(titles, 2).items).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });
});