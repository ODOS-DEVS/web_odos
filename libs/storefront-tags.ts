/**
 * Cache tags for a store's public data (UX-029). Server fetches of a store
 * carry these, so saving the store can expire them at once instead of the
 * storefront serving the old contact details for another minute or more.
 */
export const STOREFRONTS_TAG = "storefronts";

/** A store fetched by id or by slug — both spellings are tagged and expired. */
export const storefrontTag = (idOrSlug: string) => `store:${idOrSlug.trim().toLowerCase()}`;
