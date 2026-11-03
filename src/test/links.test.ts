import { describe, expect, it } from "vitest";
import { visibleLinks } from "@/lib/movies";

describe("download links", () => {
  it("hides links with empty URLs", () => {
    expect(visibleLinks({ links: [{ label: "Server 1", url: "" }, { label: "720p", url: "https://app.example/x" }] })).toEqual([{ label: "720p", url: "https://app.example/x" }]);
  });
  it("shows the official app link first", () => {
    expect(visibleLinks({ dl: "https://app.example", links: [] })[0]?.label).toBe("Download Now");
  });
});
