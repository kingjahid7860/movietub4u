import { describe, expect, it } from "vitest";
import { correctedTitle, movieSeason, parseTitleQuery, publishedSeason, SEARCH_DELAY } from "@/lib/title-search";
import { MOVIES } from "@/lib/movies";

describe("admin search rules", () => {
  it("fetches after exactly 350ms idle", () => { expect(SEARCH_DELAY).toBe(350); });
  it.each(["Solo Leveling S01", "Solo Leveling s1", "Solo Leveling Season 1"])("cleans %s", (q) => {
    expect(parseTitleQuery(q)).toEqual({ query: "Solo Leveling", season: 1 });
  });
  it("corrects solo laviling without dropping its second word", () => {
    expect(correctedTitle("solo laviling", ["Solo Leveling", "Solo", "Solo: A Star Wars Story"])).toBe("Solo Leveling");
  });
  it("does not publish every season when only S01 was saved", () => {
    const template = MOVIES.find((m) => m.type === "Anime");
    if (!template) throw new Error("Missing test fixture");
    const m = { ...template, t: "Solo Leveling S01", season: 1, tmdb: 127532 };
    expect(publishedSeason({ title: "Solo Leveling S02", season: 2, tmdb: 127532 }, [m])).toBeUndefined();
    expect(publishedSeason({ title: "Solo Leveling S01", season: 1, tmdb: 127532 }, [m])).toBe(m);
  });
  it("retains explicit season metadata for post-save badges", () => {
    expect(movieSeason({ t: "Solo Leveling", slug: "solo-leveling", season: 2, type: "Anime" })).toBe(2);
  });
});