"use client";

import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { cn } from "@/libs/cn";

/**
 * A bottom sheet for phones: rises from the bottom edge, scrolls inside, and
 * keeps its footer above the home indicator. From `sm` up it is a centred
 * panel. Shares the focus trap, Escape and scroll lock with every other dialog.
 */
export function Sheet({
  open,
  onClose,
  title,
  labelId,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  labelId: string;
  children: ReactNode;
  /** Pinned under the scrolling body, e.g. a "Show results" button. */
  footer?: ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useScrollLockedEscape(open, onClose, dialogRef);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-foreground/40 backdrop-blur-[1px]"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        className={cn(
          "rise-in relative flex max-h-[88dvh] w-full flex-col rounded-t-2xl bg-surface shadow-xl sm:max-w-lg sm:rounded-2xl",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-5">
          <h2 id={labelId} className="text-base font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="press grid size-11 place-items-center rounded-full hover:bg-surface-muted"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        {footer && (
          <div className="border-t border-line px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
