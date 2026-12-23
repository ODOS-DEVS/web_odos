"use client";

import { useCallback, useMemo } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { notificationsService } from "@/services/notifications.service";
import { notificationQueries, queryKeys } from "@/services/queries";
import { useSession } from "./use-auth";

/** The shopper's notifications and unread badge count. Private, so it waits for a session. */
const PAGE = 20;

export function useNotifications() {
  const session = useSession();
  // The backend pages by limit/offset and reports `has_more`. Pages are appended
  // as the reader scrolls (see the sentinel in the view); already-loaded pages
  // are kept rather than refetched with a wider limit.
  const query = useInfiniteQuery({ ...notificationQueries.pages(PAGE), enabled: Boolean(session) });
  const { fetchNextPage } = query;

  const notifications = useMemo(() => {
    const seen = new Set<string>();
    // A notification created between two page loads shifts the offsets by one,
    // so the next page can repeat the previous page's last row.
    return (query.data?.pages ?? []).flatMap((page) => page.items).filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [query.data]);
  const first = query.data?.pages[0];
  const loadOlder = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);

  return {
    notifications,
    unreadCount: first?.unreadCount ?? 0,
    totalCount: first?.totalCount ?? 0,
    hasMore: Boolean(query.hasNextPage),
    /** Appends the next page. */
    loadOlder,
    isLoadingMore: query.isFetchingNextPage,
    /** The next page failed; the loaded ones are still shown. */
    isLoadMoreError: query.isFetchNextPageError,
    isPending: query.isPending,
    isError: query.isError && !query.data,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { keys?: string[]; markAll?: boolean }) => notificationsService.markRead(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}
