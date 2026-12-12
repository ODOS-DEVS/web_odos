"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsService } from "@/services/notifications.service";
import { notificationQueries, queryKeys } from "@/services/queries";
import { useSession } from "./use-auth";

/** The shopper's notifications and unread badge count. Private, so it waits for a session. */
const PAGE = 20;

export function useNotifications() {
  const session = useSession();
  // The backend has always paginated and always reported `has_more`, and the
  // service has always read it -- but nothing ever asked for a second page, so
  // anybody with more than twenty notifications simply could not reach the rest.
  const [limit, setLimit] = useState(PAGE);
  const query = useQuery({ ...notificationQueries.list(limit), enabled: Boolean(session) });

  return {
    notifications: query.data?.items ?? [],
    unreadCount: query.data?.unreadCount ?? 0,
    totalCount: query.data?.totalCount ?? 0,
    hasMore: Boolean(query.data?.hasMore),
    /** Widens the page rather than appending one: see the note in the view. */
    loadOlder: () => setLimit((current) => current + PAGE),
    isLoadingMore: query.isFetching && limit > PAGE,
    isPending: query.isPending,
    isError: query.isError,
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
