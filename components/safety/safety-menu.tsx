"use client";

import { useState } from "react";
import { Ban, Flag, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBlock, useUnblock } from "@/hooks/use-safety";
import { cn } from "@/libs/cn";
import { blockCopy, reportCopy } from "@/libs/safety";
import type { Block } from "@/types/safety";
import { useSignInFirst } from "./report-button";
import { ReportDialog } from "./report-dialog";

const itemClass =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

/** "Report" and "Block" for a conversation or a review: the two places people are met. */
export function SafetyMenu({
  target,
  targetId,
  name,
  knownAs,
  myBlockId = null,
  className,
}: {
  target: "chat_thread" | "review" | "service_review";
  targetId: string;
  /** Who would be blocked, as they are named here. */
  name: string;
  knownAs: Block["knownAs"];
  /** Set when I already blocked them, which turns Block into Unblock. */
  myBlockId?: string | null;
  className?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<"report" | "block" | null>(null);
  const block = useBlock();
  const unblock = useUnblock();
  const signInFirst = useSignInFirst();

  const choose = (next: "report" | "block") => {
    setMenuOpen(false);
    signInFirst(() => setDialog(next));
  };

  const undo = (blockId: string) =>
    unblock.mutate(blockId, {
      onSuccess: () => toast.success(`You unblocked ${name}`),
      onError: (error) => toast.error(error.message),
    });

  return (
    <>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Report or block ${name}`}
            className={cn(
              "press grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground sm:size-9",
              className,
            )}
          >
            <MoreHorizontal className="size-4.5" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-60 p-1.5">
          <button type="button" className={itemClass} onClick={() => choose("report")}>
            <Flag className="size-4 shrink-0 text-muted" aria-hidden />
            {reportCopy(target).title}
          </button>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              if (!myBlockId) return choose("block");
              setMenuOpen(false);
              undo(myBlockId);
            }}
          >
            <Ban className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="truncate">
              {myBlockId ? "Unblock" : "Block"} {name}
            </span>
          </button>
        </PopoverContent>
      </Popover>

      {dialog === "report" && <ReportDialog target={target} targetId={targetId} onClose={() => setDialog(null)} />}
      <ConfirmDialog
        open={dialog === "block"}
        title={`Block ${name}?`}
        description={blockCopy(knownAs)}
        confirmLabel="Block"
        pending={block.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          block.mutate(
            { source: target, sourceId: targetId },
            {
              onSuccess: () => {
                setDialog(null);
                toast.success(`You blocked ${name}`, { description: "You can unblock them in your account." });
              },
              onError: (error) => toast.error(error.message),
            },
          )
        }
      />
    </>
  );
}
