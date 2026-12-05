import { describe, expect, it } from "vitest";
import { fetchAllPages } from "@/lib/fetch-all-pages";

describe("fetchAllPages", () => {
  it("keeps reading full pages until every row is returned", async () => {
    const rows = Array.from({ length: 2505 }, (_, index) => index + 1);
    const ranges: [number, number][] = [];

    const result = await fetchAllPages(async (from, to) => {
      ranges.push([from, to]);
      return rows.slice(from, to + 1);
    });

    expect(result).toHaveLength(2505);
    expect(result[0]).toBe(1);
    expect(result[2504]).toBe(2505);
    expect(ranges).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it("returns an empty result without a hard-coded row cap", async () => {
    await expect(fetchAllPages(async () => [])).resolves.toEqual([]);
  });
});