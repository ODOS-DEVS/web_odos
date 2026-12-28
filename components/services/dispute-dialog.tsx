"use client";

import { createPortal } from "react-dom";
import { type ChangeEvent, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { useAddDisputeEvidence, useRaiseDispute } from "@/hooks/use-services";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { ApiError } from "@/services/http";
import { DISPUTE_OUTCOMES, DISPUTE_REASONS } from "@/types/services";

/** The API refuses a description under twenty characters, so the form says so. */
const MIN_DESCRIPTION = 20;

const MAX_EVIDENCE = 15;

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,application/pdf";

/**
 * Raising a dispute about work that was paid for.
 *
 * This replaces a bare confirm dialog that moved the booking to `disputed` and
 * recorded nothing. It left support deciding where real money goes from a
 * status and one line of free text, and gave the provider no idea what they
 * were accused of.
 *
 * So it asks for three things: what went wrong, in the customer's own words;
 * a reason code, so operations can count how often work is left unfinished;
 * and photographs, which for most of these arguments are the whole case.
 *
 * Deliberately clear that raising this does not take the money back. The hold
 * stays where it is and stops counting down — an administrator settles it
 * either way, and promising a refund here would be a promise this cannot keep.
 */
export function RaiseDisputeDialog({
  bookingId,
  bookingNumber,
  amountHeld,
  open,
  onClose,
}: {
  bookingId: string;
  bookingNumber: string;
  amountHeld: number;
  open: boolean;
  onClose: () => void;
}) {
  const raise = useRaiseDispute(bookingId);
  const addEvidence = useAddDisputeEvidence(bookingId);
  const fileInput = useRef<HTMLInputElement>(null);

  const [reasonCode, setReasonCode] = useState("");
  const [description, setDescription] = useState("");
  const [desiredOutcome, setDesiredOutcome] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useScrollLockedEscape(open, onClose, dialogRef);

  const trimmed = description.trim();
  const busy = raise.isPending || addEvidence.isPending;
  const canSubmit = !busy && Boolean(reasonCode) && trimmed.length >= MIN_DESCRIPTION;

  const pickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (picked.length === 0) return;

    setFiles((current) => {
      const room = MAX_EVIDENCE - current.length;
      if (room <= 0) {
        toast.error(`You can file ${MAX_EVIDENCE} files.`);
        return current;
      }
      return [...current, ...picked.slice(0, room)];
    });
  };

  const submit = () => {
    raise.mutate(
      {
        reasonCode,
        description: trimmed,
        desiredOutcome: desiredOutcome || null,
      },
      {
        onSuccess: async (dispute) => {
          // The dispute is open and the hold is frozen. A failed upload is the
          // lesser problem, and must not read as a failed complaint.
          if (files.length > 0) {
            try {
              await addEvidence.mutateAsync({ files });
            } catch (error) {
              toast.error(
                error instanceof ApiError
                  ? `Dispute raised, but the files didn't attach: ${error.message}`
                  : "Dispute raised, but the files didn't attach. You can add them below.",
              );
            }
          }

          onClose();
          setReasonCode("");
          setDescription("");
          setDesiredOutcome("");
          setFiles([]);
          toast.success(`Raised as ${dispute.reference}. ODOS will review it with both of you.`);
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "We couldn't raise that dispute.",
          ),
      },
    );
  };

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
        aria-labelledby="dispute-heading"
        className="rise-in relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6"
      >
        <h2 id="dispute-heading" className="text-lg font-semibold">
          What went wrong?
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">
          {amountHeld > 0 ? (
            <>
              ODOS is still holding{" "}
              <strong className="text-foreground">{formatMoney(amountHeld)}</strong> on booking{" "}
              {bookingNumber}. Raising this stops it being released while our team reviews it with
              you and the provider.
            </>
          ) : (
            <>
              Our team will review booking {bookingNumber} with you and the provider.
            </>
          )}
        </p>

        <div className="mt-5 space-y-4">
          <fieldset>
            <legend className="mb-1.5 block text-sm font-medium">
              What is the problem?
            </legend>
            <div className="flex flex-wrap gap-2">
              {DISPUTE_REASONS.map((reason) => {
                const on = reasonCode === reason.value;
                return (
                  <button
                    key={reason.value}
                    type="button"
                    onClick={() => setReasonCode(reason.value)}
                    aria-pressed={on}
                    className={cn(
                      "press min-h-11 rounded-full border px-3 py-1.5 text-sm sm:min-h-9",
                      on
                        ? "border-accent bg-accent font-medium text-accent-foreground"
                        : "border-line bg-surface hover:border-foreground",
                    )}
                  >
                    {reason.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Tell us what happened</span>
            <textarea
              className={cn(inputClass, "h-28 resize-y py-3")}
              maxLength={4000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What was agreed, what was actually done, and when. The more specific you are, the faster this is settled."
            />
            <span className="mt-1 block text-xs text-muted">
              {trimmed.length < MIN_DESCRIPTION
                ? `At least ${MIN_DESCRIPTION} characters — ${MIN_DESCRIPTION - trimmed.length} to go.`
                : `${trimmed.length} characters.`}
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              What would you like done?{" "}
              <span className="font-normal text-muted">(optional)</span>
            </span>
            <select
              className={inputClass}
              value={desiredOutcome}
              onChange={(event) => setDesiredOutcome(event.target.value)}
            >
              <option value="">I&apos;m not sure</option>
              {DISPUTE_OUTCOMES.map((outcome) => (
                <option key={outcome.value} value={outcome.value}>
                  {outcome.label}
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="mb-1.5 block text-sm font-medium">
              Photos or documents <span className="font-normal text-muted">(optional)</span>
            </span>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPT}
              className="sr-only"
              onChange={pickFiles}
              aria-label="Add photos or documents"
            />
            {files.length > 0 && (
              <ul className="mb-2 flex flex-wrap gap-2">
                {files.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-muted py-1 pl-3 pr-1.5 text-xs"
                  >
                    <span className="truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => setFiles((c) => c.filter((_, i) => i !== index))}
                      aria-label={`Remove ${file.name}`}
                      className="-my-2 -mr-1 grid size-9 shrink-0 place-items-center rounded-full hover:bg-foreground/10"
                    >
                      <X className="size-3" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInput.current?.click()}
              disabled={busy || files.length >= MAX_EVIDENCE}
            >
              <ImagePlus className="size-4" aria-hidden />
              {files.length > 0 ? "Add more" : "Add photos"}
            </Button>
            <span className="mt-1 block text-xs text-muted">
              For most disputes a photograph settles it faster than anything written.
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Button type="button" size="lg" className="w-full" onClick={submit} disabled={!canSubmit}>
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {addEvidence.isPending ? "Attaching files…" : "Raising…"}
              </>
            ) : (
              "Raise this dispute"
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
