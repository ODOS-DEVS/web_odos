"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useBlocks, useUnblock } from "@/hooks/use-safety";
import { formatDate } from "@/libs/format";
import type { Block } from "@/types/safety";

const MET: Record<Block["knownAs"], string> = {
  shop: "Shop",
  shopper: "Shopper",
  reviewer: "Wrote a review",
};

/** Everyone this account blocked. A blocked reviewer disappears from the page, so this is the way back. */
export function BlockedList() {
  const blocks = useBlocks();
  const unblock = useUnblock();

  if (blocks.isPending) return <div className="h-12 animate-pulse rounded-lg bg-surface-muted" aria-busy="true" />;
  if (blocks.isError)
    return (
      <p className="text-sm text-muted">
        We couldn’t load this list.{" "}
        <button type="button" onClick={() => blocks.refetch()} className="press font-medium text-accent underline">
          Try again
        </button>
      </p>
    );
  if (blocks.data.length === 0) return <p className="text-sm text-muted">You haven’t blocked anyone.</p>;

  return (
    <ul className="divide-y divide-line">
      {blocks.data.map((block) => (
        <li key={block.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{block.name}</p>
            <p className="mt-0.5 text-xs text-muted">
              {MET[block.knownAs]}, blocked {formatDate(block.createdAt)}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Unblock ${block.name}`}
            disabled={unblock.isPending && unblock.variables === block.id}
            onClick={() =>
              unblock.mutate(block.id, {
                onSuccess: () => toast.success(`You unblocked ${block.name}`),
                onError: (error) => toast.error(error.message),
              })
            }
          >
            Unblock
          </Button>
        </li>
      ))}
    </ul>
  );
}
