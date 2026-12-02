import { describe, expect, it } from "vitest";
import { isHttpLink, visibleLinks } from "@/lib/movies";

describe("optional watch links", () => {
  it("does not enable Watch Online when the admin has not entered a URL", () => {
    expect(isHttpLink(undefined)).toBe(false);
    expect(isHttpLink("")).toBe(false);
    expect(isHttpLink("   ")).toBe(false);
  });

  it("accepts only an entered HTTP or HTTPS watch URL", () => {
    expect(isHttpLink("https://official.example/watch")).toBe(true);
    expect(isHttpLink("http://official.example/watch")).toBe(true);
    expect(isHttpLink("watch-here")).toBe(false);
  });

  it("keeps watch-only entries visible without inventing a download URL", () => {
    expect(visibleLinks({ links: [{ label: "Season 1", url: "", watchUrl: "https://official.example/season-1" }] })).toEqual([
      { label: "Season 1", url: "", watchUrl: "https://official.example/season-1" },
    ]);
  });
});