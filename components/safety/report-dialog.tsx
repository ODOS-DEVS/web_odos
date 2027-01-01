"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { useReport } from "@/hooks/use-safety";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { cn } from "@/libs/cn";
import { reportCopy, reportReasons } from "@/libs/safety";
import type { ReportReason, ReportTarget } from "@/types/safety";

/** Mount it to open it: each report starts from an empty form. */
export function ReportDialog({
  target,
  targetId,
  onClose,
}: {
  target: ReportTarget;
  targetId: string;
  onClose: () => void;
}) {
  const report = useReport();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  useScrollLockedEscape(true, onClose, dialogRef);

  const copy = reportCopy(target);

  const send = () => {
    if (!reason || report.isPending) return;
    report.mutate(
      { target, targetId, reason, note },
      {
        onSuccess: (thanks) => {
          onClose();
          toast.success(thanks);
        },
      },
    );
  };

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
        aria-labelledby="report-heading"
        className="rise-in relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6"
      >
        <h2 id="report-heading" className="text-lg font-semibold">
          {copy.title}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">{copy.description}</p>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-medium">What’s wrong with it?</legend>
          <div className="flex flex-wrap gap-2">
            {reportReasons(target).map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={reason === value}
                onClick={() => setReason(value)}
                className={cn(
                  "press min-h-11 rounded-full border px-3.5 py-1.5 text-sm sm:min-h-9",
                  reason === value
                    ? "border-accent bg-accent font-medium text-accent-foreground"
                    : "border-line bg-surface hover:border-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium">
            Anything to add? <span className="font-normal text-muted">(optional)</span>
          </span>
          <textarea
            className={cn(inputClass, "h-24 resize-y py-3")}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>

        {report.isError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {report.error.message}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <Button size="lg" className="w-full" onClick={send} disabled={!reason || report.isPending}>
            {report.isPending ? "Sending…" : "Send report"}
          </Button>
          <Button variant="outline" size="lg" className="w-full" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
