"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, MessageCircle, X } from "lucide-react";
import { ChatConversation } from "@/components/chat/chat-view";
import { Media } from "@/components/ui/media";
import { useSession } from "@/hooks/use-auth";
import { useChatThreads } from "@/hooks/use-chats";
import { cn } from "@/libs/cn";
import { formatChatListTime } from "@/libs/format";
import { phoneSheetClass, usePhoneSheet } from "./use-phone-sheet";
import type { ChatThread } from "@/types/chat";

/** Pages that are already a full-screen conversation — a floating copy there would be noise. */
const HIDDEN_ON = [/^\/stores\/[^/]+\/chat$/];

function DockThreadRow({ thread, onOpen }: { thread: ChatThread; onOpen: () => void }) {
  const unread = thread.unreadCount > 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="press flex min-h-14 w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground max-sm:px-4"
    >
      <Media
        src={thread.counterpartAvatarUrl}
        name={thread.counterpartName}
        sizes="36px"
        className="size-9 shrink-0 rounded-full"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">{thread.counterpartName}</p>
          <span className="shrink-0 text-xs text-muted sm:text-[11px]">
            {formatChatListTime(thread.lastMessageAt ?? thread.updatedAt)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          {unread && (
            <>
              <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
              <span className="sr-only">Unread:</span>
            </>
          )}
          <p className={cn("truncate text-[13px] sm:text-xs", unread ? "font-medium text-foreground" : "text-muted")}>
            {thread.lastMessage ?? "No messages yet"}
          </p>
        </div>
      </div>
    </button>
  );
}

/**
 * A messenger-style dock pinned bottom-right on every page: the conversation list collapsed into a
 * button, opening to the threads and then to one conversation, without leaving the page the shopper
 * is on. Signed-out visitors never see it, and it stays out of the way of the full chat pages.
 */
/** See `AssistantDock` — `open`/`onOpenChange` let `SupportDock` drive this panel. */
export function ChatDock({
  open: controlledOpen,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} = {}) {
  const session = useSession();
  const pathname = usePathname();
  const { threads, unreadCount, isPending } = useChatThreads();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  // Stable, because effects below depend on it — a new function each render
  // would re-register their listeners on every keystroke elsewhere.
  const setOpen = useCallback(
    (next: boolean) => (isControlled ? onOpenChange?.(next) : setUncontrolledOpen(next)),
    [isControlled, onOpenChange],
  );
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const threadOpenRef = useRef(false);
  useEffect(() => {
    threadOpenRef.current = openThreadId !== null;
  }, [openThreadId]);

  useEffect(() => {
    if (!open) return;

    // Report and Block open over the dock, outside its element: using them
    // must not close the conversation underneath.
    const hasDialogOver = (target: EventTarget | null) =>
      document.querySelector('[aria-modal="true"]') !== null ||
      (target instanceof Element && target.closest("[data-radix-popper-content-wrapper]") !== null);

    const closeOutside = (event: PointerEvent) => {
      if (hasDialogOver(event.target)) return;
      if (dockRef.current && event.target instanceof Node && !dockRef.current.contains(event.target)) {
        setOpen(false);
        setOpenThreadId(null);
      }
    };

    // Escape steps back out of a thread first, then closes the dock.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || hasDialogOver(event.target)) return;
      if (threadOpenRef.current) setOpenThreadId(null);
      else setOpen(false);
    };

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  // A full-screen sheet on a phone, sized to what the keyboard leaves visible.
  usePhoneSheet(open, dockRef);

  if (!session || HIDDEN_ON.some((pattern) => pattern.test(pathname))) return null;
  if (isControlled && !open) return null;

  const activeThread = threads.find((t) => t.id === openThreadId) ?? null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unreadCount > 0 ? `Messages, ${unreadCount} unread` : "Messages"}
        className="press support-dock fixed right-3 z-40 flex items-center gap-2 rounded-full bg-foreground px-4 py-3 text-background shadow-lg sm:right-6"
      >
        <MessageCircle className="size-5" aria-hidden />
        <span className="text-sm font-semibold">Messages</span>
        {unreadCount > 0 && (
          <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      ref={dockRef}
      role="dialog"
      aria-label="Messages"
      className={cn(
        "fixed right-4 bottom-4 z-40 flex w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xl sm:right-6 sm:bottom-6",
        phoneSheetClass,
      )}
    >
      {activeThread ? (
        <ChatConversation
          peer={{ name: activeThread.counterpartName, logoUrl: activeThread.counterpartAvatarUrl, slug: null }}
          threadId={activeThread.id}
          about={activeThread.about}
          thread={activeThread}
          onBack={() => setOpenThreadId(null)}
          // Shorter than the full-page conversation so the dock stays a dock;
          // on a phone it fills the sheet.
          className="h-[26rem] rounded-none border-0 max-sm:h-auto max-sm:min-h-0 max-sm:flex-1"
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5 max-sm:px-4 max-sm:pt-[calc(0.5rem+env(safe-area-inset-top))]">
            <h2 className="text-[15px] font-semibold sm:text-sm">Messages</h2>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimise messages"
                className="press hidden size-8 place-items-center rounded-full text-muted hover:bg-surface-muted sm:grid"
              >
                <ChevronDown className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close messages"
                className="press grid size-11 place-items-center rounded-full text-muted hover:bg-surface-muted sm:size-8"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </div>

          <div className="max-h-[10.5rem] divide-y divide-line overflow-y-auto overscroll-contain [scrollbar-gutter:stable] max-sm:max-h-none max-sm:flex-1">
            {isPending ? (
              <div className="space-y-2 p-3" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-muted" />
                ))}
              </div>
            ) : threads.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted">
                No conversations yet. Message a store from its page to start one.
              </p>
            ) : (
              threads.map((thread) => (
                <DockThreadRow key={thread.id} thread={thread} onOpen={() => setOpenThreadId(thread.id)} />
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
