import { describe, expect, it } from "vitest";
import type { ProviderProject } from "@/types/services";
import { buildGalleryItems, framesForProject } from "./work-gallery";

const project = (images: [string, "before" | "after" | "gallery"][], extra: Partial<ProviderProject> = {}): ProviderProject => ({
  id: "p1",
  serviceId: null,
  title: "Master bath",
  summary: null,
  description: null,
  location: null,
  completedOn: null,
  durationLabel: null,
  tags: [],
  isPublished: true,
  sortOrder: 0,
  coverUrl: null,
  images: images.map(([url, kind], i) => ({ id: `i${i}`, url, caption: null, kind, sortOrder: i })),
  ...extra,
});

describe("framesForProject", () => {
  it("pairs befores with afters in order and keeps the leftovers as photos", () => {
    const frames = framesForProject(
      project([
        ["b1", "before"],
        ["a1", "after"],
        ["b2", "before"],
        ["g1", "gallery"],
        ["a2", "after"],
        ["b3", "before"],
      ]),
    );
    expect(frames).toEqual([
      { type: "compare", before: "b1", after: "a1", caption: null },
      { type: "compare", before: "b2", after: "a2", caption: null },
      { type: "photo", url: "g1", caption: null },
      { type: "photo", url: "b3", caption: null },
    ]);
  });

  it("shows a project with only gallery photos as photos", () => {
    expect(framesForProject(project([["g1", "gallery"]]))).toEqual([{ type: "photo", url: "g1", caption: null }]);
  });
});

describe("buildGalleryItems", () => {
  it("puts projects first and does not repeat a photo already in a project", () => {
    const items = buildGalleryItems(
      [project([["a1", "after"]], { coverUrl: "a1" })],
      [
        { url: "a1", caption: null },
        { url: "listing-1", caption: "Front room" },
        { url: "listing-1", caption: null },
      ],
      "Tiling",
    );
    expect(items.map((i) => [i.id, i.title, i.coverUrl])).toEqual([
      ["p1", "Master bath", "a1"],
      ["photo-1", "Front room", "listing-1"],
    ]);
  });

  it("drops a project with no photographs", () => {
    expect(buildGalleryItems([project([])], [], "Tiling")).toEqual([]);
  });
});
