import { describe, expect, it } from "vitest";
import { groupTrades } from "./service-categories";
import type { ServiceCategory } from "@/types/services";

/**
 * The "Add service" category picker listed all fifty categories flat, in API
 * order, with two leading spaces on the children — which browsers collapse,
 * so the eight parent groups looked like forty-two peers. A vendor could file
 * a listing under "Home & Repairs" itself, and the discovery page counts
 * listings per *trade*: that listing then appeared in no tile at all, while
 * its would-be trade read "0 providers".
 */

const cat = (id: string, title: string, parentId: string | null = null): ServiceCategory => ({
  id,
  slug: id,
  title,
  subtitle: null,
  icon: null,
  imageUrl: null,
  parentId,
  sortOrder: 0,
});

const CATEGORIES = [
  cat("tech", "Tech & Business"),
  cat("plumbers", "Plumbers", "home"),
  cat("home", "Home & Repairs"),
  cat("web", "Web & app developers", "tech"),
  cat("electricians", "Electricians", "home"),
];

describe("groupTrades", () => {
  it("puts each trade under its group, both alphabetical", () => {
    const groups = groupTrades(CATEGORIES);
    expect(groups.map((g) => g.title)).toEqual(["Home & Repairs", "Tech & Business"]);
    expect(groups[0].trades.map((t) => t.title)).toEqual(["Electricians", "Plumbers"]);
  });

  it("offers no group as a choice of its own", () => {
    const offered = groupTrades(CATEGORIES).flatMap((g) => g.trades.map((t) => t.id));
    expect(offered).not.toContain("home");
    expect(offered).not.toContain("tech");
  });

  it("drops a group with nothing under it rather than showing an empty one", () => {
    const groups = groupTrades([...CATEGORIES, cat("empty", "Nobody Does This")]);
    expect(groups.map((g) => g.title)).not.toContain("Nobody Does This");
  });

  it("survives an empty catalogue", () => {
    expect(groupTrades([])).toEqual([]);
  });

  it("ignores a trade whose group is missing, rather than inventing one", () => {
    expect(groupTrades([cat("orphan", "Orphaned trade", "gone")])).toEqual([]);
  });
});
