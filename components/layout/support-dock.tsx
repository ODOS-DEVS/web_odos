"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { AssistantDock } from "@/components/assistant/assistant-dock";
import { ChatDock } from "@/components/chat/chat-dock";
import { useChatThreads } from "@/hooks/use-chats";
import { useSession } from "@/hooks/use-auth";
import { cn } from "@/libs/cn";
import { showHelpLauncher } from "@/libs/mobile-chrome";

/**
 * One floating button for both ways of getting help.
 *
 * There used to be two, stacked — "Ask ODOS" above "Messages" — which is two
 * permanent obstructions in the corner of every page, and on a narrow screen
 * they crowd whatever is underneath. The mobile app has long used a single
 * launcher that opens a short menu; this matches it.
 *
 * The panels themselves are the existing AssistantDock and ChatDock, driven
 * through their controlled props. Rebuilding either would mean a second
 * implementation of a working conversation surface.
 */


type Panel = "assistant" | "messages" | null;

export function SupportDock() {
  const pathname = usePathname();
  const session = useSession();
  const { unreadCount } = useChatThreads();

  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Escape and outside-click close the menu. The panels handle their own
  // Escape, so this only ever applies to the menu itself.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [menuOpen]);

  // Hidden where it would cover the page's own action: the assistant page, a
  // vendor thread, the cart and checkout (UX-010).
  if (!showHelpLauncher(pathname)) return null;

  // Only one panel at a time: opening one closes the other, so two
  // conversation surfaces can never overlap in the same corner.
  const open = (next: Panel) => {
    setMenuOpen(false);
    setPanel(next);
  };

  if (panel === "assistant") {
    return <AssistantDock open onOpenChange={(next) => !next && setPanel(null)} />;
  }
  if (panel === "messages") {
    return <ChatDock open onOpenChange={(next) => !next && setPanel(null)} />;
  }

  const unread = session ? unreadCount : 0;

  return (
    <div ref={rootRef} className="support-dock fixed right-3 z-40 flex flex-col items-end gap-2 sm:right-6">
      {menuOpen && (
        <div
          role="menu"
          aria-label="Get help"
          className="w-56 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => open("assistant")}
            className="press flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-muted"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">Ask ODOS</span>
              <span className="block truncate text-xs text-muted">Find things, track orders</span>
            </span>
          </button>

          {/* Messages needs an account — there are no conversations without
              one. Offering it signed out would open an empty panel. */}
          {session && (
            <button
              type="button"
              role="menuitem"
              onClick={() => open("messages")}
              className="press flex w-full items-center gap-3 border-t border-line px-4 py-3 text-left hover:bg-surface-muted"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted">
                <MessageCircle className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Messages</span>
                <span className="block truncate text-xs text-muted">Your vendor conversations</span>
              </span>
              {unread > 0 && (
                <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setMenuOpen((previous) => !previous)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label={unread > 0 ? `Get help, ${unread} unread messages` : "Get help"}
        className={cn(
          // A 44px icon on phones, so it never covers a price or a hero tile (UX-010).
          "press relative flex size-11 items-center justify-center gap-2 rounded-full shadow-lg transition-colors sm:size-auto sm:px-4 sm:py-3",
          menuOpen ? "bg-foreground text-background" : "bg-accent text-accent-foreground",
        )}
      >
        {menuOpen ? <X className="size-5" aria-hidden /> : <Sparkles className="size-5" aria-hidden />}
        <span className="hidden text-sm font-semibold sm:inline">Help</span>
        {/* Carried onto the closed button, so an unread message is still
            visible without opening the menu to find it. */}
        {!menuOpen && unread > 0 && (
          <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-foreground px-1.5 text-[11px] font-semibold text-background">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </div>
  );
}
