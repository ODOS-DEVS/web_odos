import { ODOS_PHONE_TEL } from "@/libs/odos-contact";
import { CONFIG } from "@/utils/config";

/**
 * The JSON-LD ODOS tells search engines about itself.
 *
 * Product pages already described their own product. What was missing was the
 * site: nothing said who ODOS is, or that it has a search anyone can send a
 * query to. Those are the two things a search engine needs before it can show
 * a brand panel or a site-search box.
 *
 * Only facts that are true and already public go in here. No invented founding
 * date, no social profiles that may not exist, no address nobody has confirmed
 * -- a wrong `sameAs` is worse than an absent one, because it ties the brand to
 * somebody else's account.
 */

const SITE = CONFIG.SITE_URL.replace(/\/$/, "");

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE}/#organization`,
    name: "ODOS",
    url: SITE,
    description: "A Ghanaian marketplace where many vendors share one cart and one checkout.",
    areaServed: { "@type": "Country", name: "Ghana" },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      telephone: ODOS_PHONE_TEL,
      areaServed: "GH",
      availableLanguage: ["en"],
    },
  };
}

export function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE}/#website`,
    name: "ODOS",
    url: SITE,
    publisher: { "@id": `${SITE}/#organization` },
    // Matches the real search form, which submits `q` to /products. A
    // SearchAction pointing at a route that does not read the parameter would
    // be a broken promise rendered directly into Google's results.
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE}/products?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** The trail a shopper actually walked to reach a product. */
export function productBreadcrumbJsonLd(
  product: { name: string; categoryName?: string | null; categorySlugs?: string[] },
  /**
   * The real categories, used to turn the product's category *name* into its
   * slug. The products endpoint sends `category: "Home & Furniture"` and no
   * slug, and slugifying the name would usually land on `home-furniture` but
   * has no guarantee of it -- so the slug is looked up rather than guessed, and
   * the crumb is left out when there is no match. Matched on `categoryName`,
   * which is what the mapper calls it; reading `category` silently produced a
   * two-crumb trail on every product, which looked like working.
   */
  categories: { name: string; slug: string }[] = [],
) {
  const trail: { name: string; item?: string }[] = [
    { name: "Home", item: SITE },
    { name: "Products", item: `${SITE}/products` },
  ];

  // Only when the category is real and addressable. A crumb that 404s is worse
  // than a shorter trail.
  // The product carries its own category slug -- `category_slugs` is populated
  // and always has been. The name lookup stays as the fallback for a product
  // whose slugs were never filled in, so the crumb still appears rather than
  // vanishing on older rows.
  const ownSlug = product.categorySlugs?.[0];
  const matched = product.categoryName
    ? categories.find((c) => c.name.toLowerCase() === product.categoryName!.toLowerCase())
    : undefined;
  const slug = ownSlug ?? matched?.slug;
  const label = product.categoryName ?? matched?.name;
  if (slug && label) {
    trail.push({ name: label, item: `${SITE}/categories/${slug}` });
  }

  // The product itself is the current page, so it carries no `item`.
  trail.push({ name: product.name });

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      ...(crumb.item ? { item: crumb.item } : {}),
    })),
  };
}
