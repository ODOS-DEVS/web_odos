import type { ServiceCategory } from "@/types/services";

/**
 * The trades, under the group each belongs to, both alphabetical.
 *
 * The API returns a flat list in its own order. A vendor picking from fifty
 * ungrouped options has to know already which one ODOS calls their trade.
 * Groups with no trades under them are dropped rather than rendered empty.
 */
export function groupTrades(categories: ServiceCategory[]) {
  const parents = categories.filter((c) => !c.parentId);
  const byParent = new Map<string, ServiceCategory[]>();
  for (const category of categories) {
    if (!category.parentId) continue;
    const list = byParent.get(category.parentId) ?? [];
    list.push(category);
    byParent.set(category.parentId, list);
  }
  return parents
    .map((parent) => ({
      id: parent.id,
      title: parent.title,
      trades: (byParent.get(parent.id) ?? []).sort((a, b) => a.title.localeCompare(b.title)),
    }))
    .filter((group) => group.trades.length > 0)
    .sort((a, b) => a.title.localeCompare(b.title));
}
