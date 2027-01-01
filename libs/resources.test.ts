import { describe, expect, it } from "vitest";
import { headingId, parseInline, plainText, safeHref, tableOfContents } from "./resource-body";
import { buildTopicIndex, pickStartHere, pickWhatsNew } from "./resource-hub";
import { GUEST, meetsRequirement, resolveCta, viewerAudiences, type ResourceViewer } from "./resource-cta";
import { safeEmbedUrl, videoAspect, videoPlayback } from "./resource-embed";
import {
  audienceChips,
  clockDuration,
  matchesInterest,
  readSearchParams,
  searchHref,
  timeLabel,
  viewsLabel,
  writeSearchParams,
} from "./resource-format";
import { toBlocks, toResourceDetail, toResourceHome, toResourcePage, toResourceSummary } from "./resource-mappers";
import { isoDuration, resourceJsonLd } from "./resource-seo";

const shopper: ResourceViewer = { signedIn: true, isVendor: false, offerings: [] };
const applicant: ResourceViewer = { signedIn: true, isVendor: false, offerings: [], hasApplied: true };
const productVendor: ResourceViewer = { signedIn: true, isVendor: true, offerings: ["products"] };
const provider: ResourceViewer = { signedIn: true, isVendor: true, offerings: ["services"] };
const hybrid: ResourceViewer = { signedIn: true, isVendor: true, offerings: ["products", "services"] };
const legacyVendor: ResourceViewer = { signedIn: true, isVendor: true, offerings: [] };

describe("safeHref", () => {
  it("allows https and site-relative paths", () => {
    expect(safeHref("https://odos.market/x")).toBe("https://odos.market/x");
    expect(safeHref("/seller/vouchers")).toBe("/seller/vouchers");
    expect(safeHref("  /help  ")).toBe("/help");
  });
  it("refuses everything else", () => {
    for (const bad of [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "java\tscript:alert(1)",
      "data:text/html,hi",
      "http://odos.market",
      "//evil.com/x",
      "/\\evil.com",
      "mailto:a@b.c",
      "",
      null,
      undefined,
      "vbscript:x",
    ]) {
      expect(safeHref(bad as string)).toBeNull();
    }
  });
});

describe("parseInline", () => {
  it("parses bold, italic and links", () => {
    expect(parseInline("Tap **Save** then _done_ or see [vouchers](/seller/vouchers).")).toEqual([
      { type: "text", text: "Tap " },
      { type: "bold", text: "Save" },
      { type: "text", text: " then " },
      { type: "italic", text: "done" },
      { type: "text", text: " or see " },
      { type: "link", text: "vouchers", href: "/seller/vouchers", external: false },
      { type: "text", text: "." },
    ]);
  });
  it("renders unsafe links as their label only", () => {
    expect(parseInline("[click](javascript:alert`1`)")).toEqual([{ type: "text", text: "click" }]);
    expect(plainText("[click](javascript:alert(1))")).not.toContain("javascript");
    expect(parseInline("x [a](http://x.com) y")).toEqual([{ type: "text", text: "x a y" }]);
  });
  it("marks external links", () => {
    expect(parseInline("[ODOS](https://odos.market)")[0]).toMatchObject({ type: "link", external: true });
  });
  it("leaves snake_case and lone markers alone", () => {
    expect(parseInline("feature_key and 2*3")).toEqual([{ type: "text", text: "feature_key and 2*3" }]);
  });
  it("never produces markup from HTML", () => {
    expect(plainText("<img src=x onerror=alert(1)> **hi**")).toBe("<img src=x onerror=alert(1)> hi");
  });
  it("handles empty input", () => {
    expect(parseInline("")).toEqual([]);
    expect(parseInline(null)).toEqual([]);
  });
});

describe("viewer audiences and requirements", () => {
  it("derives audiences like the server", () => {
    expect(viewerAudiences(GUEST)).toEqual(["everyone", "shoppers"]);
    expect(viewerAudiences(productVendor)).toContain("product_vendors");
    expect(viewerAudiences(provider)).toEqual(["everyone", "shoppers", "service_providers"]);
    expect(viewerAudiences(hybrid)).toEqual(expect.arrayContaining(["product_vendors", "service_providers", "hybrid_vendors"]));
    // A store from before business types existed sells products.
    expect(viewerAudiences(legacyVendor)).toContain("product_vendors");
  });
  it("checks requirements", () => {
    expect(meetsRequirement(GUEST, "none")).toBe(true);
    expect(meetsRequirement(GUEST, "signed_in")).toBe(false);
    expect(meetsRequirement(shopper, "signed_in")).toBe(true);
    expect(meetsRequirement(shopper, "vendor")).toBe(false);
    expect(meetsRequirement(productVendor, "service_provider")).toBe(false);
    expect(meetsRequirement(provider, "service_provider")).toBe(true);
    expect(meetsRequirement(provider, "product_vendor")).toBe(false);
    expect(meetsRequirement(hybrid, "product_vendor")).toBe(true);
    // A vendor flag without a session grants nothing.
    expect(meetsRequirement({ signedIn: false, isVendor: true, offerings: ["products"] }, "vendor")).toBe(false);
  });
});

describe("resolveCta", () => {
  const cta = { label: "Create a voucher", href: "/seller/vouchers", requires: "vendor" as const };
  it("opens for a viewer who qualifies", () => {
    expect(resolveCta(cta, productVendor, "/resources/x")).toEqual({
      state: "open",
      label: "Create a voucher",
      href: "/seller/vouchers",
      external: false,
    });
  });
  it("sends guests to sign in, back to the page", () => {
    const r = resolveCta(cta, GUEST, "/resources/vouchers");
    expect(r?.state).toBe("needs");
    if (r?.state === "needs") expect(r.action.href).toBe("/login?next=%2Fresources%2Fvouchers");
  });
  it("never links a shopper into the seller centre", () => {
    const r = resolveCta(cta, shopper, "/resources/x");
    expect(r?.state).toBe("needs");
    if (r?.state === "needs") {
      expect(r.action.href.startsWith("/seller")).toBe(false);
      expect(r.action.href).toBe("/account?tab=vendor&apply=1");
    }
  });
  it("points applicants at their application", () => {
    const r = resolveCta(cta, applicant, "/r");
    if (r?.state === "needs") expect(r.action.href).toBe("/account?tab=vendor");
    else throw new Error("expected needs");
  });
  it("tells a product vendor how to switch services on", () => {
    const r = resolveCta({ ...cta, requires: "service_provider" }, productVendor, "/r");
    if (r?.state === "needs") expect(r.action.href).toBe("/seller/services");
    else throw new Error("expected needs");
  });
  it("drops unsafe or empty CTAs", () => {
    expect(resolveCta({ ...cta, href: "javascript:alert(1)", requires: "none" }, hybrid, "/")).toBeNull();
    expect(resolveCta({ ...cta, label: " " }, hybrid, "/")).toBeNull();
    expect(resolveCta(null, hybrid, "/")).toBeNull();
  });
  it("opens public CTAs for guests", () => {
    expect(resolveCta({ label: "Browse deals", href: "/deals", requires: "none" }, GUEST, "/")?.state).toBe("open");
  });
});

describe("embeds", () => {
  it("accepts only the two trusted players", () => {
    expect(safeEmbedUrl("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")).toEqual({
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
      provider: "youtube",
    });
    expect(safeEmbedUrl("https://player.vimeo.com/video/123456?h=abc123&autoplay=1")?.src).toBe(
      "https://player.vimeo.com/video/123456?h=abc123",
    );
    expect(safeEmbedUrl("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBeNull();
    expect(safeEmbedUrl("http://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")).toBeNull();
    expect(safeEmbedUrl("https://evil.com/embed/x")).toBeNull();
    expect(safeEmbedUrl("https://www.youtube-nocookie.com/embed/../../x")).toBeNull();
  });
  it("plays files as <video> with an https poster", () => {
    const v = {
      provider: "cloudinary" as const,
      embedUrl: null,
      videoUrl: "https://res.cloudinary.com/x/video/upload/a.mp4",
      thumbnailUrl: "https://res.cloudinary.com/x/a.jpg",
      width: null,
      height: null,
      durationSeconds: 90,
    };
    expect(videoPlayback(v)).toEqual({ type: "video", src: v.videoUrl, poster: v.thumbnailUrl });
    expect(videoPlayback({ ...v, videoUrl: "http://x/a.mp4" })).toBeNull();
    expect(videoPlayback({ ...v, provider: "youtube" })).toBeNull();
    expect(videoPlayback(null)).toBeNull();
  });
  it("derives a sane aspect ratio", () => {
    expect(videoAspect(null)).toBe("16 / 9");
    expect(videoAspect({ width: 1080, height: 1920 } as never)).toBe("1080 / 1920");
    expect(videoAspect({ width: 100, height: 1 } as never)).toBe("16 / 9");
  });
});

describe("formatting", () => {
  it("labels time honestly", () => {
    expect(timeLabel({ kind: "video", durationSeconds: 245, readingMinutes: null })).toBe("4 min watch");
    expect(timeLabel({ kind: "video", durationSeconds: null, readingMinutes: 3 })).toBeNull();
    expect(timeLabel({ kind: "guide", durationSeconds: null, readingMinutes: 3 })).toBe("3 min read");
    expect(timeLabel({ kind: "guide", durationSeconds: null, readingMinutes: null })).toBeNull();
    expect(clockDuration(205)).toBe("3:25");
    expect(clockDuration(3725)).toBe("1:02:05");
    expect(clockDuration(0)).toBeNull();
  });
  it("shows views only when meaningful", () => {
    expect(viewsLabel(3)).toBeNull();
    expect(viewsLabel(10)).toBe("10 views");
    expect(viewsLabel(1500)).toBe("1.5k views");
    expect(viewsLabel(12000)).toBe("12k views");
  });
  it("matches interests", () => {
    expect(matchesInterest({ audiences: ["everyone"] }, "shoppers")).toBe(true);
    expect(matchesInterest({ audiences: ["product_vendors"] }, "shoppers")).toBe(false);
    expect(matchesInterest({ audiences: ["hybrid_vendors"] }, "service_providers")).toBe(true);
    expect(matchesInterest({ audiences: ["hybrid_vendors"] }, "shoppers")).toBe(false);
    expect(matchesInterest({ audiences: ["shoppers"] }, "all")).toBe(true);
  });
  it("hides chips for everyone", () => {
    expect(audienceChips(["everyone", "shoppers"])).toEqual([]);
    expect(audienceChips(["service_providers"])).toEqual(["Service providers"]);
  });
});

describe("search params", () => {
  it("round-trips known params and drops unknown ones", () => {
    const p = readSearchParams(new URLSearchParams("q=vouchers&kind=video&audience=shoppers&category=grow-your-store&sort=newest&kind2=x"));
    expect(p).toEqual({ q: "vouchers", kind: "video", audience: "shoppers", category: "grow-your-store", sort: "newest" });
    expect(writeSearchParams(p)).toBe("q=vouchers&kind=video&audience=shoppers&category=grow-your-store&sort=newest");
  });
  it("rejects bad values", () => {
    expect(readSearchParams({ kind: "lesson", audience: "admins", sort: "random", category: "../x" })).toEqual({});
  });
  it("omits the default sort", () => {
    expect(writeSearchParams({ q: "x", sort: "relevance" })).toBe("q=x");
    expect(writeSearchParams({ sort: "recommended" })).toBe("");
    expect(searchHref({})).toBe("/resources/search");
  });
});

describe("mappers", () => {
  const wire = {
    id: "1",
    slug: "create-a-voucher",
    kind: "video",
    title: "Create a voucher",
    summary: "Reward loyal shoppers",
    cover_image_url: null,
    category: { id: "c", slug: "grow-your-store", title: "Grow your store" },
    tags: ["vouchers"],
    audiences: ["product_vendors", "nonsense"],
    is_featured: true,
    is_members_only: false,
    published_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
    reading_minutes: null,
    duration_seconds: null,
    video: {
      provider: "youtube",
      embed_url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      video_url: null,
      thumbnail_url: "https://res.cloudinary.com/x.jpg",
      width: 1920,
      height: 1080,
      duration_seconds: 120,
    },
    feature_key: "vouchers",
    cta: { label: "Open vouchers", href: "/seller/vouchers", requires: "vendor" },
    stats: { views: 42, helpful: 3, not_helpful: 1 },
  };

  it("maps a summary", () => {
    const r = toResourceSummary(wire);
    expect(r.audiences).toEqual(["product_vendors"]);
    expect(r.durationSeconds).toBe(120);
    expect(r.stats).toEqual({ views: 42, helpful: 3, notHelpful: 1 });
    expect(r.cta?.requires).toBe("vendor");
    expect(r.video?.embedUrl).toContain("youtube-nocookie");
  });

  it("survives junk", () => {
    const r = toResourceSummary({ kind: "lesson", cta: { label: "x" }, video: { provider: "flash" } });
    expect(r.kind).toBe("guide");
    expect(r.cta).toBeNull();
    expect(r.video).toBeNull();
    expect(toResourceSummary(null).slug).toBe("");
  });

  it("keeps only known, complete blocks", () => {
    expect(
      toBlocks([
        { type: "paragraph", text: "Hi" },
        { type: "html", text: "<b>no</b>" },
        { type: "steps", items: [{ title: "One", text: "Do it", image_url: "https://res.cloudinary.com/a.jpg" }, {}] },
        { type: "qa", items: [{ q: "Why?", a: "Because" }, { q: "No answer" }] },
        { type: "list", items: [] },
        { type: "image", url: "" },
      ]),
    ).toEqual([
      { type: "paragraph", text: "Hi" },
      { type: "steps", items: [{ title: "One", text: "Do it", imageUrl: "https://res.cloudinary.com/a.jpg" }] },
      { type: "qa", items: [{ q: "Why?", a: "Because" }] },
    ]);
  });

  it("maps detail viewer state", () => {
    const d = toResourceDetail({ ...wire, body: [], related: [wire, { title: "no slug" }], viewer: { bookmarked: true, feedback: "helpful" } });
    expect(d.related).toHaveLength(1);
    expect(d.viewer).toEqual({ bookmarked: true, feedback: "helpful" });
    expect(toResourceDetail({ ...wire, viewer: null }).viewer).toEqual({ bookmarked: null, feedback: null });
  });

  it("drops empty sections and zero kinds from home", () => {
    const h = toResourceHome({
      sections: [
        { id: "a", title: "Featured", kind: "featured", resources: [wire] },
        { id: "b", title: "Empty", kind: "latest", resources: [] },
      ],
      categories: [{ id: "c", slug: "s", title: "T", count: 2 }],
      kinds: [{ kind: "video", count: 2 }, { kind: "guide", count: 0 }, { kind: "lesson", count: 4 }],
      audience: ["shoppers"],
    });
    expect(h.sections.map((s) => s.id)).toEqual(["a"]);
    expect(h.kinds).toEqual([{ kind: "video", count: 2 }]);
    expect(toResourceHome(undefined)).toEqual({ sections: [], categories: [], kinds: [], audience: [] });
  });

  it("maps a page", () => {
    expect(toResourcePage({ items: [wire], total: 30, limit: 24, offset: 0 }).total).toBe(30);
  });
});

describe("json-ld", () => {
  const base = toResourceDetail({
    id: "1",
    slug: "a",
    kind: "video",
    title: "Video",
    summary: "**Bold** summary",
    published_at: "2026-12-01T00:00:00Z",
    video: {
      provider: "youtube",
      embed_url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      thumbnail_url: "https://res.cloudinary.com/x.jpg",
    },
    duration_seconds: 125,
  });
  it("describes a real video as a VideoObject", () => {
    const ld = resourceJsonLd(base, "https://odos.market/");
    expect(ld["@type"]).toBe("VideoObject");
    expect(ld).toMatchObject({ description: "Bold summary", duration: "PT2M5S", url: "https://odos.market/resources/a" });
  });
  it("falls back to an Article without a playable asset", () => {
    expect(resourceJsonLd({ ...base, video: null }, "https://odos.market")["@type"]).toBe("Article");
  });
  it("formats durations", () => {
    expect(isoDuration(0)).toBe("PT0S");
    expect(isoDuration(3600)).toBe("PT1H");
  });
});

describe("on this page", () => {
  it("makes stable heading anchors", () => {
    expect(headingId("**Before** you start!", 3)).toBe("before-you-start-3");
    expect(headingId("***", 1)).toBe("section-1");
  });
  it("lists headings and un-introduced steps and questions", () => {
    const toc = tableOfContents([
      { type: "paragraph", text: "Intro" },
      { type: "steps" },
      { type: "heading", text: "Fees" },
      { type: "steps" },
      { type: "qa" },
    ]);
    expect(toc.map((t) => t.text)).toEqual(["Step by step", "Fees", "Questions and answers"]);
    expect(toc[1].id).toBe("fees-2");
  });
});

describe("hub structure", () => {
  const item = (id: string, over: Partial<ReturnType<typeof toResourceSummary>> = {}) => ({
    ...toResourceSummary({ id, slug: id, title: id, kind: "guide", audiences: ["everyone"] }),
    ...over,
  });
  const cat = (slug: string, audience: "shoppers" | "product_vendors" | null = null, count = 0) => ({
    id: slug,
    slug,
    title: slug,
    description: null,
    icon: null,
    audience,
    count,
  });
  const shop = { id: "shop", slug: "shop", title: "Shop" };
  const sell = { id: "sell", slug: "sell", title: "Sell" };

  it("groups the library by topic and puts the interest's own topics first", () => {
    const items = [
      item("a", { category: shop, audiences: ["shoppers"] }),
      item("b", { category: sell, audiences: ["product_vendors"] }),
      item("c", { category: sell, audiences: ["everyone"] }),
    ];
    const all = buildTopicIndex([cat("shop", "shoppers"), cat("sell", "product_vendors"), cat("empty")], items, "all");
    expect(all.map((t) => [t.category.slug, t.total])).toEqual([
      ["shop", 1],
      ["sell", 2],
    ]);
    const sellers = buildTopicIndex([cat("shop", "shoppers"), cat("sell", "product_vendors")], items, "product_vendors");
    expect(sellers.map((t) => t.category.slug)).toEqual(["sell"]);
    const partial = buildTopicIndex([cat("shop", "shoppers", 9)], items, "all", { complete: false });
    expect(partial[0].total).toBe(9);
  });

  it("picks at most three starting points without updates or repeats", () => {
    const sections = [
      { id: "f", title: "F", subtitle: null, kind: "featured" as const, resources: [item("a"), item("u", { kind: "update" }), item("b"), item("c"), item("d")] },
      { id: "s", title: "S", subtitle: null, kind: "collection" as const, resources: [item("a"), item("e", { audiences: ["shoppers"] })] },
    ];
    expect(pickStartHere(sections, "all").map((r) => r.id)).toEqual(["a", "b", "c"]);
    const latest = { id: "l", title: "L", subtitle: null, kind: "latest" as const, resources: [item("a"), item("x")] };
    const news = pickWhatsNew([item("u", { kind: "update" })], [latest], "all", ["a"]);
    expect(news.map((r) => r.id)).toEqual(["u", "x"]);
  });
});
