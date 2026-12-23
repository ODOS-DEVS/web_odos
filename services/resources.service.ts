import { RESOURCE_ENDPOINTS } from "@/libs/api-endpoint";
import {
  toResourceCategory,
  toResourceDetail,
  toResourceHome,
  toResourceList,
  toResourcePage,
} from "@/libs/resource-mappers";
import type {
  ResourceCategory,
  ResourceDetail,
  ResourceHome,
  ResourceListParams,
  ResourcePage,
  ResourceSuggestionInput,
  ResourceSummary,
} from "@/types/resources";
import { apiFetch } from "./http";

/**
 * The Resources hub's API. Reads are public; the server personalises `for_you`
 * and the detail's `viewer` block when a session is attached (the default).
 */
export const resourcesService = {
  async home(): Promise<ResourceHome> {
    return toResourceHome(await apiFetch<unknown>(RESOURCE_ENDPOINTS.home, { revalidate: 120 }));
  },

  async list(params: ResourceListParams & { limit?: number; offset?: number }): Promise<ResourcePage> {
    return toResourcePage(
      await apiFetch<unknown>(RESOURCE_ENDPOINTS.list, { query: { ...params }, revalidate: 60 }),
    );
  },

  async categories(): Promise<ResourceCategory[]> {
    const raw = await apiFetch<unknown>(RESOURCE_ENDPOINTS.categories, { revalidate: 300 });
    const list = Array.isArray(raw) ? raw : ((raw as { items?: unknown[] } | null)?.items ?? []);
    return list.map(toResourceCategory).filter((c) => c.slug);
  },

  async detail(slug: string): Promise<ResourceDetail> {
    return toResourceDetail(await apiFetch<unknown>(RESOURCE_ENDPOINTS.detail(slug), { revalidate: 60 }));
  },

  recordView: (slug: string, visitorId?: string) =>
    apiFetch<void>(RESOURCE_ENDPOINTS.view(slug), { method: "POST", body: { visitor_id: visitorId } }),

  recordPlay: (slug: string, event: "play" | "complete", visitorId?: string) =>
    apiFetch<void>(RESOURCE_ENDPOINTS.play(slug), { method: "POST", body: { event, visitor_id: visitorId } }),

  async feedback(slug: string, helpful: boolean, visitorId?: string): Promise<{ helpful: number; notHelpful: number }> {
    const raw = await apiFetch<{ helpful?: number; not_helpful?: number } | undefined>(RESOURCE_ENDPOINTS.feedback(slug), {
      method: "POST",
      body: { helpful, visitor_id: visitorId },
    });
    return { helpful: raw?.helpful ?? 0, notHelpful: raw?.not_helpful ?? 0 };
  },

  bookmark: (slug: string) => apiFetch<void>(RESOURCE_ENDPOINTS.bookmark(slug), { method: "PUT" }),
  unbookmark: (slug: string) => apiFetch<void>(RESOURCE_ENDPOINTS.bookmark(slug), { method: "DELETE" }),

  async bookmarks(): Promise<ResourceSummary[]> {
    return toResourceList(await apiFetch<unknown>(RESOURCE_ENDPOINTS.bookmarks, { revalidate: false }));
  },

  async history(): Promise<ResourceSummary[]> {
    return toResourceList(await apiFetch<unknown>(RESOURCE_ENDPOINTS.history, { revalidate: false }));
  },

  suggest: (input: ResourceSuggestionInput) =>
    apiFetch<void>(RESOURCE_ENDPOINTS.suggestions, { method: "POST", body: input }),
};
