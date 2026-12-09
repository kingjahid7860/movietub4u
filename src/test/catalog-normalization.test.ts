import { describe, expect, it } from "vitest";
import { hasGenre, normalizeMovie } from "@/lib/movies";

describe("catalog normalization", () => {
  it("does not crash when a record reaches a genre filter without genres", () => {
    expect(hasGenre({ genres: undefined } as unknown as Parameters<typeof hasGenre>[0], "Comedy")).toBe(false);
  });

  it("keeps bot-added anime and episodes renderable when genres are missing", () => {
    const movie = normalizeMovie({
      title: "Psyren",
      type: "Anime",
      episodes: [{ s: 1, e: 1, title: "Episode 1", url: "https://example.com/episode-1" }],
      links: [{ label: "Season pack", url: "https://example.com/pack" }],
    }, "psyren");

    expect(movie.slug).toBe("psyren");
    expect(movie.type).toBe("Anime");
    expect(movie.genres).toEqual(["Drama"]);
    expect(hasGenre(movie, "Comedy")).toBe(false);
    expect(movie.episodes).toEqual([{ s: 1, e: 1, title: "Episode 1", url: "https://example.com/episode-1" }]);
    expect(movie.links).toEqual([{ label: "Season pack", url: "https://example.com/pack" }]);
  });

  it("reads the bot's singular genre field without losing the episode list", () => {
    const movie = normalizeMovie({
      t: "Example Series",
      type: "Series",
      genre: "Action, Adventure",
      episodes: [{ s: 2, e: 4, title: "Episode 4", url: "https://example.com/e4" }],
    }, "example-series");

    expect(movie.genres).toEqual(["Action", "Adventure"]);
    expect(hasGenre(movie, "Action")).toBe(true);
    expect(movie.episodes?.[0]?.e).toBe(4);
  });
});