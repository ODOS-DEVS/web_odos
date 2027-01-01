import type { Metadata } from "next";
import CONFIG from "@/utils/config";

/**
 * Title, description, canonical address and share card for one page. A page's `openGraph` replaces the
 * layout's whole block, image included, so every part is set here.
 */
export function pageMetadata({ title, description, path, image }: { title: string; description: string; path: string; image?: string | null }): Metadata {
  const images = [image || "/opengraph-image.png"];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: CONFIG.SITE_NAME, title, description, url: path, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
