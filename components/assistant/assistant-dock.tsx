"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { Maximize2, Sparkles, X } from "lucide-react";
import { AssistantConversation } from "./assistant-conversation";
import { usePathname } from "next/navigation";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { phoneSheetClass, usePhoneSheet } from "@/components/chat/use-phone-sheet";
import { cn } from "@/libs/cn";

/**
 * The assistant launcher, pinned above the chat dock.
 *
 * Deliberately a separate surface from `ChatDock`: that one is conversations with real vendors,
 * this one is the ODOS Assistant. Stacking them rather than merging keeps "message a shop" and
 * "ask ODOS" from being confused for each other. The vertical offset is what keeps the two
 * buttons from overlapping — `ChatDock` owns `bottom-4`/`sm:bottom-6`.
 */
/**
 * Where a floating launcher would be in the way: its own full page, a dedicated vendor chat
 * thread, and checkout, where nothing should compete with paying.
 */
const HIDDEN_ON = [/^\/assistant$/, /^\/stores\/[^/]+\/chat$/, /^\/checkout/];

/**
 * `open`/`onOpenChange` let a parent drive this panel. `SupportDock` does, so
 * one floating button can offer both the assistant and messages — a second
 * launcher of its own would put two buttons back on the screen.
 *
 * Uncontrolled it behaves exactly as before, which keeps it usable on its own.
 */
export function AssistantDock({
  open: controlledOpen,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} = {}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  // Stable, because effects below depend on it — a new function each render
  // would re-register their listeners on every keystroke elsewhere.
  const setOpen = useCallback(
    (next: boolean) => (isControlled ? onOpenChange?.(next) : setUncontrolledOpen(next)),
    [isControlled, onOpenChange],
  );

  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  // Escape closes it and focus stays inside while it is open (it is modal).
  useScrollLockedEscape(open, close, panelRef);
  // Full screen on a phone, sized to the visible area above the keyboard.
  usePhoneSheet(open, panelRef);

  if (HIDDEN_ON.some((pattern) => pattern.test(pathname))) return null;

  // Controlled: the parent owns the button, so render only the panel.
  if (isControlled && !open) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ask the ODOS Assistant"
        className="press fixed right-4 bottom-20 z-40 flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-accent-foreground shadow-lg sm:right-6 sm:bottom-24"
      >
        <Sparkles className="size-4" aria-hidden />
        <span className="hidden text-sm font-medium min-[380px]:inline">Ask ODOS</span>
      </button>
    );
  }

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-dock-title"
      className={cn(
        "fixed right-4 bottom-20 z-40 flex h-[min(32rem,calc(100dvh-7rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xl sm:right-6 sm:bottom-24",
        phoneSheetClass,
      )}
    >
      <header className="flex items-center gap-2 border-b border-line px-3 py-2 sm:px-4 sm:py-3 max-sm:pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <h2 id="assistant-dock-title" className="min-w-0 flex-1 truncate text-[15px] font-semibold sm:text-sm">
          ODOS Assistant
        </h2>
        <Link
          href="/assistant"
          onClick={() => setOpen(false)}
          aria-label="Open the assistant full screen"
          className="press grid size-11 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground sm:size-8"
        >
          <Maximize2 className="size-4" aria-hidden />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close the assistant"
          className="press grid size-11 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground sm:size-8"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <AssistantConversation className="min-h-0 flex-1" autoFocus />
    </div>
  );
}
