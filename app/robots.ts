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
export default function robots(): MetadataRoute.Robots {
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
