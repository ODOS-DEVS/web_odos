"use client";

import { toast } from "sonner";
import { Bell, CheckCheck } from "lucide-react";
import { RequireLogin } from "@/components/auth/require-login";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { useMarkNotificationsRead, useNotifications } from "@/hooks/use-notifications";
import { NotificationItem } from "./notification-item";

function NotificationsList() {
  const { notifications, unreadCount, hasMore, loadOlder, isLoadingMore, isLoadMoreError, isPending, isError, error, refetch } =
    useNotifications();
  const markRead = useMarkNotificationsRead();

  if (isPending) {
    return (
      <div className="mt-5 space-y-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mt-5">
        <QueryError error={error} onRetry={() => refetch()} title="We couldn’t load your notifications" />
      </div>
    );
  }

  return (
    <>
      <div className="mt-6 flex min-h-10 items-center justify-between gap-4">
        {/* Nothing at all is reported by the empty state below, which says it better.
            Saying this over an empty page as well is two answers to a question nobody
            asked. Above a list of read notifications it is correct and stays -- that
            list is history, and having none unread is the news. */}
        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          {notifications.length === 0
            ? ""
            : unreadCount === 0
              ? "You’re all caught up"
              : `${unreadCount} unread`}
        </p>
        {unreadCount > 0 && (
          <button
            type="button"
            disabled={markRead.isPending}
            onClick={() =>
              markRead.mutate(
                { markAll: true },
                { onError: () => toast.error("We couldn't mark those as read") },
              )
            }
            className="press flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60 pointer-coarse:h-11"
          >
            <CheckCheck className="size-4" aria-hidden />
            {markRead.isPending ? "Marking…" : "Mark all read"}
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-6 text-muted" aria-hidden />}
          iconBadge
          title="No notifications yet"
          description="Updates about your orders and account will show up here."
          className="mt-5"
        />
      ) : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <NotificationItem notification={notification} />
            </li>
          ))}
        </ul>
      )}

      {notifications.length > 0 &&
        (isLoadMoreError ? (
          <div className="mt-5">
            <QueryError error={error} onRetry={loadOlder} title="We couldn’t load older notifications" />
          </div>
        ) : (
          // Older notifications arrive on their own as the reader nears the end.
          <InfiniteSentinel
            hasMore={hasMore}
            loading={isLoadingMore}
            onLoadMore={loadOlder}
            endLabel={notifications.length > 20 ? "That’s every notification" : undefined}
          />
        ))}
    </>
  );
}

export function NotificationsView() {
  return (
    <Container className="py-8 sm:py-12">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Notifications</h1>
        <RequireLogin next="/notifications" message="Log in to see your notifications.">
          <NotificationsList />
        </RequireLogin>
      </div>
    </Container>
  );
}
