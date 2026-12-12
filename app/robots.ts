import type { MetadataRoute } from "next";
import { CONFIG } from "@/utils/config";

/**
 * What crawlers may read.
 *
 * Everything disallowed here is either private or meaningless to a crawler: a
 * signed-out bot sees an empty cart and a login redirect, so letting it spend
 * its crawl budget there costs real indexing of the catalogue and gains
 * nothing. `/api` is listed for the same reason -- JSON that duplicates pages
 * the crawler already has.
 *
 * This is not a security boundary and is not relied on as one: every private
 * route is gated server-side. It is a hint about where the value is.
 */
/**
 * The one host whose pages belong in a search index.
 *
 * Staging runs the same build and would otherwise serve the same `Allow: /`,
 * which invites crawlers to index a second copy of the whole catalogue and
 * compete with production for its own rankings. Worse, staging carries test
 * orders and half-finished campaigns, so what gets indexed is not even true.
 */
const INDEXABLE_ORIGIN = "https://odos.market";

export default function robots(): MetadataRoute.Robots {
  // Anything that is not production -- staging, a preview deploy, a laptop --
  // asks not to be crawled at all, and offers no sitemap to crawl from.
  // Compared with any trailing slash removed: `https://odos.market/` is the
  // same origin, and letting that spelling fall through would quietly tell
  // crawlers to skip the entire production site.
  if (CONFIG.SITE_URL.replace(/\/$/, "") !== INDEXABLE_ORIGIN) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/account",
        "/cart",
        "/checkout",
        "/orders",
        "/seller",
        "/notifications",
        "/wishlist",
        "/chat",
        "/login",
        "/signup",
        "/verify-email",
        "/verify-phone",
        "/reset-password",
        "/api/",
      ],
    },
    sitemap: `${CONFIG.SITE_URL}/sitemap.xml`,
  };
}
