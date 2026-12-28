"use server";

import { revalidatePath, updateTag } from "next/cache";
import { VENDOR_ENDPOINTS } from "./api-endpoint";
import { apiFetch } from "@/services/http";
import { STOREFRONTS_TAG, storefrontTag } from "./storefront-tags";

/**
 * Called after the vendor saves their store (UX-029, D19). A privacy change —
 * turning contact details off — has to show on the public page at once, so
 * this expires the store's cached reads (by id and slug) and its page rather
 * than leaving them to the 60-second stale-while-revalidate window.
 *
 * Server actions can be called by anyone, so this takes the caller's own
 * session token and asks the API whose store that is (`GET /vendor/store`).
 * Only that store is expired; a missing or invalid session expires nothing.
 * Nothing the caller says about which store is trusted.
 */
export async function refreshStorefront(accessToken: string | null): Promise<void> {
  if (!accessToken || accessToken.length > 4096) return;
  let store: { id?: string; slug?: string };
  try {
    store = await apiFetch<{ id?: string; slug?: string }>(VENDOR_ENDPOINTS.store, {
      auth: false,
      revalidate: false,
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    return;
  }
  if (!store?.id || !store.slug) return;
  updateTag(storefrontTag(store.id));
  updateTag(storefrontTag(store.slug));
  updateTag(STOREFRONTS_TAG);
  revalidatePath(`/stores/${encodeURIComponent(store.slug)}`);
}
