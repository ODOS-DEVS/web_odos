import { describe, expect, it } from "vitest";
import { defaultLayout, normaliseLayout, SECTION_KEYS } from "./homepage-layout";

/**
 * This normaliser is the only thing standing between an admin-authored
 * payload and the marketplace's front door. It is given JSON from the network
 * and its output decides what renders, so every one of these cases is a way
 * the home page could have gone blank.
 */

const keys = (layout: ReturnType<typeof normaliseLayout>) => layout.sections.map((s) => s.key);

describe("normaliseLayout — when the payload is unusable", () => {
  it("falls back for null, undefined and primitives", () => {
    for (const bad of [null, undefined, 42, "layout", true]) {
      expect(normaliseLayout(bad).sections).toHaveLength(SECTION_KEYS.length);
      expect(normaliseLayout(bad).isDefault).toBe(true);
    }
  });

  it("falls back when sections is not an array", () => {
    expect(keys(normaliseLayout({ sections: "everything" }))).toEqual([...SECTION_KEYS]);
    expect(keys(normaliseLayout({ sections: { hero: true } }))).toEqual([...SECTION_KEYS]);
  });

  it("falls back when every section is switched off", () => {
    // The backend refuses to store this. The two deploy separately, and only
    // one of them is in front of the shopper.
    const allOff = { sections: SECTION_KEYS.map((key) => ({ key, enabled: false })) };
    expect(normaliseLayout(allOff).isDefault).toBe(true);
    expect(normaliseLayout(allOff).sections.every((s) => s.enabled)).toBe(true);
  });

  it("skips rubbish rows without losing the good ones", () => {
    const layout = normaliseLayout({ sections: [null, "deals", 7, { key: "deals" }, {}] });
    expect(keys(layout)[0]).toBe("deals");
    expect(new Set(keys(layout))).toEqual(new Set(SECTION_KEYS));
  });
});

describe("normaliseLayout — honouring the arrangement", () => {
  it("keeps the order it was given", () => {
    const layout = normaliseLayout({ sections: [{ key: "faq" }, { key: "deals" }, { key: "hero" }] });
    expect(keys(layout).slice(0, 3)).toEqual(["faq", "deals", "hero"]);
  });

  it("reads enabled, title, subtitle, limit and featured", () => {
    const layout = normaliseLayout({
      sections: [
        { key: "deals", enabled: false, title: "Bargains", subtitle: "Sub", limit: 6, featured: ["p1"] },
      ],
    });
    const deals = layout.sections.find((s) => s.key === "deals")!;
    expect(deals).toMatchObject({
      enabled: false,
      title: "Bargains",
      subtitle: "Sub",
      limit: 6,
      featured: ["p1"],
    });
  });

  it("treats a missing enabled flag as on", () => {
    // A row added by hand without the flag should show, not vanish.
    expect(normaliseLayout({ sections: [{ key: "deals" }] }).sections[0].enabled).toBe(true);
  });

  it("treats blank or non-string headings as 'use the default'", () => {
    const layout = normaliseLayout({
      sections: [{ key: "deals", title: "   ", subtitle: 42 }],
    });
    expect(layout.sections[0].title).toBeNull();
    expect(layout.sections[0].subtitle).toBeNull();
  });

  it("ignores limits that are not usable positive numbers", () => {
    for (const limit of [0, -3, "8", null, Number.NaN, Infinity]) {
      const layout = normaliseLayout({ sections: [{ key: "deals", limit }] });
      expect(layout.sections[0].limit).toBeNull();
    }
    expect(normaliseLayout({ sections: [{ key: "deals", limit: 6.7 }] }).sections[0].limit).toBe(6);
  });

  it("drops non-string featured entries rather than rendering holes", () => {
    const layout = normaliseLayout({
      sections: [{ key: "stores", featured: ["store-1", 5, null, "  ", "store-2"] }],
    });
    expect(layout.sections[0].featured).toEqual(["store-1", "store-2"]);
  });
});

describe("normaliseLayout — the two apps deploy separately", () => {
  it("puts a section the layout predates where it was designed to sit", () => {
    const stored = SECTION_KEYS.filter((key) => key !== "services").map((key) => ({ key }));
    const keys = normaliseLayout({ sections: stored }).sections.map((section) => section.key);
    expect(keys.indexOf("services")).toBe(keys.indexOf("new_arrivals") + 1);
    expect(keys.at(-1)).toBe("faq");
  });

  it("drops a section this build cannot render", () => {
    // It would occupy a position and draw nothing.
    const layout = normaliseLayout({ sections: [{ key: "testimonials" }, { key: "hero" }] });
    expect(keys(layout)).not.toContain("testimonials");
    expect(keys(layout)[0]).toBe("hero");
  });

  it("adds back a section the payload never mentioned", () => {
    // Absence means nobody expressed a preference, not "hide it".
    const layout = normaliseLayout({ sections: [{ key: "hero" }] });
    expect(new Set(keys(layout))).toEqual(new Set(SECTION_KEYS));
    expect(layout.sections.find((s) => s.key === "faq")!.enabled).toBe(true);
  });

  it("ignores a repeated section rather than rendering it twice", () => {
    const layout = normaliseLayout({
      sections: [{ key: "deals", title: "First" }, { key: "deals", title: "Second" }],
    });
    expect(keys(layout).filter((k) => k === "deals")).toHaveLength(1);
    expect(layout.sections[0].title).toBe("First");
  });

  it("reports is_default only when the server said so", () => {
    expect(normaliseLayout({ sections: [{ key: "hero" }], is_default: true }).isDefault).toBe(true);
    expect(normaliseLayout({ sections: [{ key: "hero" }], is_default: false }).isDefault).toBe(false);
    expect(normaliseLayout({ sections: [{ key: "hero" }] }).isDefault).toBe(false);
  });
});

describe("defaultLayout", () => {
  it("is every known section, enabled, in build order", () => {
    const layout = defaultLayout();
    expect(layout.sections.map((s) => s.key)).toEqual([...SECTION_KEYS]);
    expect(layout.sections.every((s) => s.enabled)).toBe(true);
    expect(layout.isDefault).toBe(true);
  });
});
