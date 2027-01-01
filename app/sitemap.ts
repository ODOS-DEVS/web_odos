import type { MetadataRoute } from "next";
import { productHref } from "@/libs/product-url";
import { catalogService } from "@/services/catalog.service";
import { CONFIG } from "@/utils/config";

/**
 * Everything on ODOS worth indexing.
 *
 * Paired with the readable product URLs: a sitemap full of
 * `/products/vendor-product-1d8dd282d2e0` tells a crawler nothing, so this
 * emits the same `productHref()` the site links with. One address per product,
 * matching the canonical, so nothing competes with itself.
 *
 * Every source is fetched independently and a failure costs only that source.
 * This matters more than it looks: `/categories` used to be prerendered from a
 * live API call without a guard, and a backend restart failed the entire
 * website build. A sitemap that fetches four endpoints is four new chances to
 * reintroduce exactly that, so none of them can take the build down -- a
 * sitemap missing its stores is a bad hour, a build that will not run is a bad
 * day.
 */

const BASE = CONFIG.SITE_URL;

/** Pages that exist whether or not the API answers. */
const STATIC_ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "", priority: 1, changeFrequency: "daily" },
  { path: "/products", priority: 0.9, changeFrequency: "daily" },
  { path: "/deals", priority: 0.9, changeFrequency: "daily" },
  { path: "/categories", priority: 0.8, changeFrequency: "weekly" },
  { path: "/stores", priority: 0.8, changeFrequency: "daily" },
  { path: "/services", priority: 0.8, changeFrequency: "daily" },
  { path: "/market", priority: 0.7, changeFrequency: "daily" },
  { path: "/help", priority: 0.4, changeFrequency: "monthly" },
  { path: "/resources", priority: 0.6, changeFrequency: "weekly" },
  { path: "/returns", priority: 0.5, changeFrequency: "monthly" },
  { path: "/sell", priority: 0.6, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/delete-account", priority: 0.3, changeFrequency: "yearly" },
];

/** One source's worth of URLs, or none if that source is unavailable. */
async function safely<T>(load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const [products, stores, categories, campaigns] = await Promise.all([
    safely(() => catalogService.products()),
    safely(() => catalogService.stores()),
    safely(() => catalogService.categories()),
    safely(() => catalogService.campaigns()),
  ]);

  return [
    ...STATIC_ROUTES.map(({ path, priority, changeFrequency }) => ({
      url: `${BASE}${path}`,
      lastModified: now,
      changeFrequency,
      priority,
    })),
    // The readable form, matching what the site links and what the canonical says.
    //
    // `lastModified` is real now. I previously left it out believing the API
    // only exposed a creation date -- it sends `updated_at` and always has, the
    // mapper simply never read it. A true modification date is the whole point
    // of the field: it tells a crawler which products are worth revisiting.
    ...products.map((product) => ({
      url: `${BASE}${productHref(product)}`,
      lastModified: new Date(product.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...stores.map((store) => ({
      url: `${BASE}/stores/${store.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...categories.map((category) => ({
      url: `${BASE}/categories/${category.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...campaigns.map((campaign) => ({
      url: `${BASE}/campaigns/${campaign.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.5,
    })),
  ];
}
