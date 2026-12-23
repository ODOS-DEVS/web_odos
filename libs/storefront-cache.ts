"use server";

import { revalidatePath, updateTag } from "next/cache";
import { STOREFRONTS_TAG, storefrontTag } from "./storefront-tags";

const SAFE = /^[a-z0-9][a-z0-9_-]{0,119}$/i;

/**
 * Called after the vendor saves their store (UX-029, D19). A privacy change —
 * turning contact details off — has to show on the public page at once, so
 * this expires the store's cached reads (by id and slug) and its page rather
 * than leaving them to the 60-second stale-while-revalidate window.
 *
 * Anyone can call a server action, so this only ever expires a cache entry
 * (the next visit refetches from the API, which is the source of truth); it
 * never writes data, and it takes nothing but a well-formed id and slug.
 */
export async function refreshStorefront(storeId: string, slug: string): Promise<void> {
  if (!SAFE.test(storeId) || !SAFE.test(slug)) return;
  updateTag(storefrontTag(storeId));
  updateTag(storefrontTag(slug));
  updateTag(STOREFRONTS_TAG);
  revalidatePath(`/stores/${slug}`);
}
