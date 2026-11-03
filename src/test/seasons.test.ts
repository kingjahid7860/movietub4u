import { describe, expect, it } from "vitest";
import { seasonTabs, type Movie } from "@/lib/movies";
const mk = (slug: string, t: string, eps: Movie["episodes"] = []): Movie => ({ slug, t, y: 2024, type: "Anime", genres: [], lang: "", dur: "", cast: "", director: "", rating: 0, ott: "", release: "", desc: "", c: ["#000", "#000"], watch: [], episodes: eps });
describe("seasonTabs", () => {
  it("links S01 and S02 posts of same show", () => {
    const a = mk("a", "Solo Leveling S01"), b = mk("b", "Solo Leveling S02");
    expect(seasonTabs(a, [a, b]).map((x) => [x.s, x.slug])).toEqual([[1, "a"], [2, "b"]]);
  });
  it("splits one post with many seasons", () => {
    const a = mk("a", "Mirzapur", [{ s: 1, e: 1, title: "x" }, { s: 2, e: 1, title: "y" }]);
    expect(seasonTabs(a, [a]).map((x) => x.s)).toEqual([1, 2]);
  });
});
