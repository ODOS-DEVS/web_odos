import type { Product } from "@/types/catalog";

/**
 * Readable product URLs that cannot rot.
 *
 * Products were addressed as `/products/vendor-product-1d8dd282d2e0` — an id a
 * shopper cannot read, a search engine learns nothing from, and nobody would
 * paste into a WhatsApp message with any confidence about what it is.
 *
 * The shape is `<slug>-<id>`, so `/products/mens-leather-sandals-vendor-product-1d8dd282d2e0`.
 * Two properties matter and both come from keeping the whole id on the end:
 *
 *  - **Lookup never depends on the slug.** The id is extracted and used; the
 *    slug is decoration. A product renamed after someone shared the link still
 *    resolves, where a slug-keyed URL would 404 the moment a vendor fixed a
 *    typo in a title.
 *  - **Old links keep working.** A bare id is still a valid address — it is
 *    the same string with an empty slug — so every link already in the wild,
 *    in an email, or in a search index continues to resolve. The page
 *    redirects it to the readable form once, and the canonical points there.
 *
 * The alternative, a separate slug column with a redirect table, buys prettier
 * URLs and a permanent obligation to keep that table correct. This buys most of
 * the benefit and cannot drift.
 */

/** Shops' ids start `vendor-product-`, ODOS's own `admin-product-`, and the oldest just `product-`. */
const ID_PATTERN = /(?:^|-)((?:vendor-|admin-)?product-[a-z0-9]+)$/i;

export function productSlug(name: string): string {
  return (name ?? "")
    .toLowerCase()
    // Apostrophes close up rather than becoming separators, so "Men's" reads
    // as "mens" and not "men-s".
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .split("-")
    .slice(0, 6)          // long enough to be readable, short enough to paste
    .join("-");
}

/** The address a product should be linked at. An id that couldn't be read back out of a slug goes without one. */
export function productHref(product: Pick<Product, "id" | "name">): string {
  const slug = productSlug(product.name);
  return slug && ID_PATTERN.test(product.id) ? `/products/${slug}-${product.id}` : `/products/${product.id}`;
}

/**
 * The id inside an address, whichever form it takes.
 *
 * Returns the parameter unchanged when no id is embedded, so an unrecognised
 * address still reaches the API and gets a real 404 rather than being turned
 * into a different wrong lookup here.
 */
export function productIdFromParam(param: string): string {
  const decoded = decodeURIComponent(param ?? "");
  return ID_PATTERN.exec(decoded)?.[1] ?? decoded;
}

/** Whether an address is already the readable form for this product. */
export function isCanonicalProductPath(param: string, product: Pick<Product, "id" | "name">): boolean {
  return decodeURIComponent(param ?? "") === productHref(product).replace("/products/", "");
}
