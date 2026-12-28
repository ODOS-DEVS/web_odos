"use client";

import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { resourcesService } from "@/services/resources.service";
import { queryKeys, resourceQueries, vendorQueries } from "@/services/queries";
import { GUEST, type ResourceViewer } from "@/libs/resource-cta";
import { visitorId } from "@/libs/resource-visitor";
import type {
  ResourceDetail,
  ResourceFeedback,
  ResourceListParams,
  ResourceSuggestionInput,
  ResourceSummary,
} from "@/types/resources";
import { useSession } from "./use-auth";
import { useMounted } from "./use-mounted";
import { useVendorStatus } from "./use-vendor";

/* ---------- Who is reading ---------- */

/**
 * The reader, for CTA decisions and the default interest.
 *
 * `viewerKey` partitions the personalised caches: "guest" (what the server
 * rendered) or the user's id. The store's offerings are only asked for when
 * the user is an approved vendor -- a shopper has no store to ask about.
 */
export function useResourceViewer(): { viewer: ResourceViewer; viewerKey: string; ready: boolean } {
  const session = useSession();
  const { isVendor, hasApplied } = useVendorStatus();
  const store = useQuery({ ...vendorQueries.store(), enabled: Boolean(session) && isVendor, retry: false });
  const offerings = store.data?.offerings;

  const viewer = useMemo<ResourceViewer>(
    () =>
      session
        ? { signedIn: true, isVendor, hasApplied: hasApplied && !isVendor, offerings: offerings ?? [] }
        : GUEST,
    [session, isVendor, hasApplied, offerings],
  );
  return {
    viewer,
    viewerKey: session?.user.id ?? "guest",
    ready: !session || !isVendor || !store.isPending,
  };
}

/* ---------- Reads ---------- */

/**
 * The hub's arranged sections. A signed-in reader asks again with their
 * session (for "for you"), showing the anonymous server render meanwhile.
 */
export function useResourceHome() {
  const queryClient = useQueryClient();
  const { viewerKey } = useResourceViewer();
  return useQuery({
    ...resourceQueries.home(viewerKey),
    placeholderData: () => queryClient.getQueryData(queryKeys.resourceHome("guest")),
  });
}

export function useResourceCategories() {
  return useQuery(resourceQueries.categories());
}

/**
 * A filtered list, a page at a time, flattened. `pageSize` is part of the
 * cache key, so the hub (which wants the whole library at once for its topic
 * index) and search can each keep their own pages.
 */
export function useResourceBrowse(params: ResourceListParams, enabled = true, pageSize?: number) {
  const query = useInfiniteQuery({ ...resourceQueries.browse(params, pageSize), enabled });
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? [])
      .flatMap((page) => page.items)
      .filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
  }, [query.data]);
  const total = query.data?.pages[0]?.total ?? 0;
  return { ...query, items, total };
}

export function useResourceDetail(slug: string) {
  const queryClient = useQueryClient();
  const { viewerKey } = useResourceViewer();
  return useQuery({
    ...resourceQueries.detail(slug, viewerKey),
    enabled: Boolean(slug),
    placeholderData: () => queryClient.getQueryData(queryKeys.resourceDetail(slug, "guest")),
  });
}

export function useSavedResources() {
  const session = useSession();
  return useQuery({ ...resourceQueries.bookmarks(), enabled: Boolean(session) });
}

/* ---------- Recently viewed ---------- */

/** What this device remembers about a resource it opened. Enough to show a card, nothing more. */
type RecentEntry = Pick<
  ResourceSummary,
  "id" | "slug" | "kind" | "title" | "summary" | "coverImageUrl" | "readingMinutes" | "durationSeconds" | "audiences"
> & { thumbnailUrl: string | null };

const RECENT_LIMIT = 12;

const useRecentStore = create<{ items: RecentEntry[]; remember: (r: ResourceSummary) => void; clear: () => void }>()(
  persist(
    (set) => ({
      items: [],
      remember: (r) =>
        set((state) => {
          const entry: RecentEntry = {
            id: r.id,
            slug: r.slug,
            kind: r.kind,
            title: r.title,
            summary: r.summary,
            coverImageUrl: r.coverImageUrl,
            thumbnailUrl: r.video?.thumbnailUrl ?? null,
            readingMinutes: r.readingMinutes,
            durationSeconds: r.durationSeconds,
            audiences: r.audiences,
          };
          return { items: [entry, ...state.items.filter((i) => i.slug !== r.slug)].slice(0, RECENT_LIMIT) };
        }),
      clear: () => set({ items: [] }),
    }),
    { name: "odos-recent-resources-v1" },
  ),
);

/** A remembered entry as a summary card can render it. */
function fromRecent(entry: RecentEntry): ResourceSummary {
  return {
    ...entry,
    category: null,
    tags: [],
    isFeatured: false,
    isMembersOnly: false,
    publishedAt: null,
    updatedAt: null,
    video: entry.thumbnailUrl
      ? {
          provider: "file",
          embedUrl: null,
          videoUrl: null,
          thumbnailUrl: entry.thumbnailUrl,
          width: null,
          height: null,
          durationSeconds: entry.durationSeconds,
        }
      : null,
    featureKey: null,
    cta: null,
    stats: { views: 0, helpful: 0, notHelpful: 0 },
  };
}

/**
 * Recently opened resources: the account's history when signed in (it follows
 * them between devices), this browser's memory otherwise.
 */
export function useRecentResources() {
  const session = useSession();
  const mounted = useMounted();
  const local = useRecentStore((s) => s.items);
  const history = useQuery({ ...resourceQueries.history(), enabled: Boolean(session) });
  const items = useMemo(() => {
    if (!mounted) return [];
    if (session && history.data) return history.data;
    return local.map(fromRecent);
  }, [mounted, session, history.data, local]);
  return { items, isLoading: Boolean(session) && history.isPending };
}

/* ---------- Events ---------- */

/**
 * Counts one view when a resource opens and remembers it locally. The server
 * de-duplicates per visitor per day, so a reload costs nothing; the ref only
 * stops React's double effects from sending twice.
 */
export function useRecordResourceView(resource: ResourceSummary | undefined) {
  const queryClient = useQueryClient();
  const remember = useRecentStore((s) => s.remember);
  const sent = useRef<string | null>(null);
  const session = useSession();
  useEffect(() => {
    if (!resource?.slug || sent.current === resource.slug) return;
    sent.current = resource.slug;
    remember(resource);
    resourcesService
      .recordView(resource.slug, visitorId())
      .then(() => {
        if (session) void queryClient.invalidateQueries({ queryKey: queryKeys.resourceHistory });
      })
      .catch(() => undefined);
  }, [resource, remember, queryClient, session]);
}

/** Video play/complete, once each per page visit. */
export function useVideoEvents(slug: string) {
  const sent = useRef(new Set<string>());
  return (event: "play" | "complete") => {
    if (sent.current.has(event)) return;
    sent.current.add(event);
    resourcesService.recordPlay(slug, event, visitorId()).catch(() => undefined);
  };
}

/* ---------- Writes ---------- */

function patchDetail(
  queryClient: ReturnType<typeof useQueryClient>,
  slug: string,
  patch: (d: ResourceDetail) => ResourceDetail,
) {
  queryClient.setQueriesData<ResourceDetail>({ queryKey: ["resources", "detail", slug] }, (d) => (d ? patch(d) : d));
}

export function useToggleBookmark(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (save: boolean) => (save ? resourcesService.bookmark(slug) : resourcesService.unbookmark(slug)),
    onMutate: async (save) => {
      await queryClient.cancelQueries({ queryKey: ["resources", "detail", slug] });
      patchDetail(queryClient, slug, (d) => ({ ...d, viewer: { ...d.viewer, bookmarked: save } }));
      return { save };
    },
    onError: (_e, save) => patchDetail(queryClient, slug, (d) => ({ ...d, viewer: { ...d.viewer, bookmarked: !save } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.resourceBookmarks }),
  });
}

/* Signed-out votes are remembered here so the choice survives a reload. */
const useLocalFeedback = create<{ votes: Record<string, ResourceFeedback>; set: (slug: string, v: ResourceFeedback) => void }>()(
  persist(
    (set) => ({
      votes: {},
      set: (slug, v) => set((s) => ({ votes: { ...s.votes, [slug]: v } })),
    }),
    { name: "odos-resource-feedback-v1" },
  ),
);

export function useResourceFeedback(resource: ResourceDetail | undefined) {
  const queryClient = useQueryClient();
  const mounted = useMounted();
  const slug = resource?.slug ?? "";
  const local = useLocalFeedback((s) => (slug ? s.votes[slug] : undefined));
  const remember = useLocalFeedback((s) => s.set);
  const mutation = useMutation({
    mutationFn: (helpful: boolean) => resourcesService.feedback(slug, helpful, visitorId()),
    onSuccess: (counts, helpful) => {
      const vote: ResourceFeedback = helpful ? "helpful" : "not_helpful";
      remember(slug, vote);
      patchDetail(queryClient, slug, (d) => ({
        ...d,
        stats: { ...d.stats, helpful: counts.helpful, notHelpful: counts.notHelpful },
        viewer: { ...d.viewer, feedback: vote },
      }));
    },
  });
  const current = resource?.viewer.feedback ?? (mounted ? (local ?? null) : null);
  return { current, mutation };
}

export function useSuggestResource() {
  return useMutation({ mutationFn: (input: ResourceSuggestionInput) => resourcesService.suggest(input) });
}
