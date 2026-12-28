"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Flag } from "lucide-react";
import { useSession } from "@/hooks/use-auth";
import { cn } from "@/libs/cn";
import { reportCopy } from "@/libs/safety";
import type { ReportTarget } from "@/types/safety";
import { ReportDialog } from "./report-dialog";

/** A report belongs to an account, so signed out this goes to log in and comes back here. */
export function useSignInFirst() {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  return (action: () => void) =>
    session ? action() : router.push(`/login?next=${encodeURIComponent(pathname || "/")}`);
}

/** A quiet way to report a shop, a product or a message. `iconOnly` where there is no room for words. */
export function ReportButton({
  target,
  targetId,
  iconOnly = false,
  className,
}: {
  target: ReportTarget;
  targetId: string;
  iconOnly?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const signInFirst = useSignInFirst();
  const label = reportCopy(target).title;

  return (
    <>
      <button
        type="button"
        onClick={() => signInFirst(() => setOpen(true))}
        aria-label={iconOnly ? label : undefined}
        className={cn(
          "press inline-flex min-h-11 items-center gap-2 rounded-lg text-sm text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:min-h-9",
          iconOnly && "size-11 justify-center rounded-full sm:size-9",
          className,
        )}
      >
        <Flag className={iconOnly ? "size-3.5" : "size-4"} aria-hidden />
        {!iconOnly && label}
      </button>
      {open && <ReportDialog target={target} targetId={targetId} onClose={() => setOpen(false)} />}
    </>
  );
}
