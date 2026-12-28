"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ChevronRight, MessageCircle, Search } from "lucide-react";
import { ChatConversation } from "@/components/chat/chat-view";
import { Media } from "@/components/ui/media";
import { useChatThreads } from "@/hooks/use-chats";
import type { ChatScope } from "@/services/chat.service";
import { useQueryParam } from "@/hooks/use-query-param";
import { cn } from "@/libs/cn";
import { formatChatListTime } from "@/libs/format";
import type { ChatThread } from "@/types/chat";

function ThreadRow({ thread, onOpen }: { thread: ChatThread; onOpen: () => void }) {
  const unread = thread.unreadCount > 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      <Media src={thread.counterpartAvatarUrl} name={thread.counterpartName} sizes="44px" className="size-11 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold">
            {thread.isSupport ? "ODOS Support" : thread.counterpartName}
          </p>
          {/* Named for the desk, not the person on it. A support reply arriving
              under an individual admin's name reads like a stranger messaging you,
              and the admin who picks it up can change mid-conversation. */}
          {thread.isSupport && (
            <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
              ODOS
            </span>
          )}
          {unread && <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden />}
          {unread && <span className="sr-only">, {thread.unreadCount} unread</span>}
        </div>
        <p className={cn("mt-0.5 truncate text-xs", unread ? "font-medium text-foreground" : "text-muted")}>
          {thread.lastMessage ?? "No messages yet"}
        </p>
      </div>
      <div className={cn("flex shrink-0 items-center gap-1", unread ? "text-accent" : "text-muted")}>
        <span className="text-xs font-medium">{formatChatListTime(thread.lastMessageAt ?? thread.updatedAt)}</span>
        <ChevronRight className="size-4" aria-hidden />
      </div>
    </button>
  );
}

function SidebarRow({ thread, active, onOpen }: { thread: ChatThread; active: boolean; onOpen: () => void }) {
  const unread = thread.unreadCount > 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active ? "true" : undefined}
      className={cn(
        "press flex w-full items-center gap-3 border-b border-line px-4 py-3.5 text-left last:border-b-0",
        active ? "bg-accent-soft" : "hover:bg-surface-muted",
      )}
    >
      <Media src={thread.counterpartAvatarUrl} name={thread.counterpartName} sizes="40px" className="size-10 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">
            {thread.isSupport ? "ODOS Support" : thread.counterpartName}
          </p>
          <span className="shrink-0 text-[11px] text-muted">{formatChatListTime(thread.lastMessageAt ?? thread.updatedAt)}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          {unread && <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />}
          <p className={cn("truncate text-xs", unread ? "font-medium text-foreground" : "text-muted")}>
            {thread.lastMessage ?? "No messages yet"}
          </p>
        </div>
      </div>
    </button>
  );
}

/**
 * One inbox, rendered for whichever side is reading it.
 *
 * `scope` has to be passed: the API defaults to the shopper's conversations,
 * so Seller Center rendered a vendor's own *shopper* inbox -- empty for a
 * vendor account -- and showed "No conversations found" while chat
 * notifications kept arriving for threads it was not asking about.
 */
export function ChatsTab({ scope = "customer" }: { scope?: ChatScope } = {}) {
  const { threads, isPending } = useChatThreads(scope);
  // Kept in the URL (like the other account tabs) so refreshing an open thread doesn't drop back to the list.
  const [activeId, setActiveId] = useQueryParam("thread");
  const [search, setSearch] = useState("");
  const activeThread = threads.find((t) => t.id === activeId) ?? null;

  const filtered = search.trim()
    ? threads.filter((t) => t.counterpartName.toLowerCase().includes(search.trim().toLowerCase()))
    : threads;

  // Phones: opening a thread from a long list left it scrolled out of view,
  // under the account header. Bring the conversation's top to the screen.
  const phoneThreadRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!activeId || !phoneThreadRef.current) return;
    if (window.matchMedia("(min-width: 64rem)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    phoneThreadRef.current.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [activeId]);

  const peerOf = (thread: ChatThread) => ({
    name: thread.counterpartName,
    logoUrl: thread.counterpartAvatarUrl,
  });

  return (
    <div className="space-y-5">
      {/* In the Seller Center the page header already says "Messages". */}
      {scope !== "vendor" && (
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Vendor conversations</h2>
          <p className="mt-1 text-sm text-muted">Keep every store chat in one place. Unread messages stay highlighted until you open the thread.</p>
        </div>
      )}

      {/* Narrow screens: the list, or the open thread full-width with a back button. */}
      <div ref={phoneThreadRef} className="scroll-mt-20 lg:hidden">
        {activeThread ? (
          <ChatConversation
            peer={peerOf(activeThread)}
            peerIsStore={scope !== "vendor"}
            threadId={activeThread.id}
            about={activeThread.about}
            thread={activeThread}
            onBack={() => setActiveId(null)}
            // The visible height on a phone: dvh, not vh (which counts the
            // space behind the browser's toolbars), less the site header
            // above and the bottom tab bar below, so the message box is
            // never hidden behind the bar.
            className="h-[calc(100dvh-9rem-env(safe-area-inset-bottom))] min-h-96 sm:h-[calc(100dvh-6rem)]"
          />
        ) : isPending ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-surface-muted" />
            ))}
          </div>
        ) : threads.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
            No conversations yet. Message a store from its page and it will show up here.
          </p>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {threads.map((thread) => (
              <ThreadRow key={thread.id} thread={thread} onOpen={() => setActiveId(thread.id)} />
            ))}
          </div>
        )}
      </div>

      {/* Wide screens: list and open thread side by side, like a desktop inbox — no navigating away. */}
      <div className="hidden overflow-hidden rounded-xl border border-line lg:flex lg:h-[75vh] lg:min-h-136">
        <div className="flex w-72 shrink-0 flex-col border-r border-line bg-surface">
          <div className="border-b border-line p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations…"
                aria-label="Search conversations"
                className="h-10 w-full rounded-full border border-line bg-surface-muted py-2 pr-3 pl-9 text-sm outline-none focus:border-foreground"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {/* "No conversations found" is a statement of fact and was being
                made before anything had been looked up, so a shopper with a
                full inbox was told it had none for as long as the request
                took. */}
            {isPending ? (
              <p role="status" className="flex items-center justify-center gap-2 p-4 text-xs text-muted">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Loading your conversations…
              </p>
            ) : filtered.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted">
                {search.trim()
                  ? "No conversations match that search."
                  : "No conversations yet."}
              </p>
            ) : (
              filtered.map((thread) => (
                <SidebarRow
                  key={thread.id}
                  thread={thread}
                  active={thread.id === activeId}
                  onOpen={() => setActiveId(thread.id)}
                />
              ))
            )}
          </div>
        </div>

        <div className="flex-1">
          {activeThread ? (
            <ChatConversation peer={peerOf(activeThread)} peerIsStore={scope !== "vendor"} threadId={activeThread.id} about={activeThread.about} thread={activeThread} className="h-full rounded-none border-0" />
          ) : (
            <div className="grid h-full place-items-center p-6 text-center">
              <div>
                <MessageCircle className="mx-auto size-8 text-muted" aria-hidden />
                <p className="mt-3 text-sm font-medium">Select a conversation</p>
                <p className="mt-1 text-xs text-muted">Pick a thread from the list to see the full conversation here.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
