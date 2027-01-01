"use client";

import { type ChangeEvent, useRef, useState } from "react";
import {
  FileText,
  Loader2,
  MessageSquareReply,
  Paperclip,
  ScaleIcon,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";
import { formatDateTime } from "@/libs/format";
import {
  useAddDisputeEvidence,
  useBookingDispute,
  useRespondToDispute,
} from "@/hooks/use-services";
import { DISPUTE_OUTCOMES, DISPUTE_REASONS } from "@/types/services";
import type { BookingDispute, DisputeEvidence } from "@/types/services";

const MIN_STATEMENT = 20;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,application/pdf";

const reasonLabel = (code: string) =>
  DISPUTE_REASONS.find((r) => r.value === code)?.label ?? "Something else";

const outcomeLabel = (code: string | null) =>
  code ? (DISPUTE_OUTCOMES.find((o) => o.value === code)?.label ?? null) : null;

/** Whose file this is, said from the reader's point of view. */
function evidenceOwner(
  evidence: DisputeEvidence,
  viewer: "customer" | "provider",
): string {
  if (evidence.actorRole === "admin") return "ODOS";
  return evidence.actorRole === viewer ? "You" : viewer === "customer" ? "Provider" : "Customer";
}

function EvidenceGrid({
  evidence,
  viewer,
}: {
  evidence: DisputeEvidence[];
  viewer: "customer" | "provider";
}) {
  if (evidence.length === 0) return null;

  return (
    <ul className="mt-2 grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 sm:grid-cols-4">
      {evidence.map((item) => (
        <li key={item.id} className="overflow-hidden rounded-xl border border-line">
          <a href={item.fileUrl} target="_blank" rel="noopener noreferrer" className="block">
            {item.fileKind === "image" ? (
              <Media
                src={item.fileUrl}
                alt={item.caption ?? "Evidence"}
                name={item.fileName ?? "Evidence"}
                sizes="(min-width: 640px) 9rem, 30vw"
                className="aspect-square"
              />
            ) : (
              <div className="grid aspect-square place-items-center bg-surface-muted p-2 text-center">
                <div>
                  <FileText className="mx-auto size-6 text-muted" aria-hidden />
                  <p className="mt-1 line-clamp-2 break-all text-[11px] text-muted">
                    {item.fileName ?? "Document"}
                  </p>
                </div>
              </div>
            )}
          </a>
          <p className="truncate px-1.5 py-1 text-[11px] text-muted">
            {evidenceOwner(item, viewer)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * A dispute, as whichever side is reading it.
 *
 * Both parties see the same record: the complaint, the reply, every file, and
 * — once settled — the outcome and the reasoning behind it. Showing a provider
 * an accusation without its evidence, or a customer a decision without a
 * reason, is how a resolution still feels arbitrary to whoever lost.
 *
 * The one asymmetry is who may act. The side that did not raise it can file a
 * statement; either side can add evidence while the case is open. Neither can
 * settle it, which is the entire reason an administrator exists in this flow.
 */
export function DisputePanel({
  bookingId,
  viewer,
  enabled = true,
}: {
  bookingId: string;
  viewer: "customer" | "provider";
  /** Only query for bookings whose status can carry a dispute. */
  enabled?: boolean;
}) {
  const { data: dispute, isPending, isError } = useBookingDispute(bookingId, enabled);
  const respond = useRespondToDispute(bookingId);
  const addEvidence = useAddDisputeEvidence(bookingId);
  const fileInput = useRef<HTMLInputElement>(null);

  const [statement, setStatement] = useState("");
  const [replying, setReplying] = useState(false);

  // A 404 is the normal answer — most bookings are never disputed.
  if (!enabled || isError || (!isPending && !dispute)) return null;
  if (isPending) {
    return (
      <p className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs text-muted">
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
        Checking the dispute…
      </p>
    );
  }
  if (!dispute) return null;

  const mine = dispute.raisedByRole === viewer;
  const open = dispute.status === "open";
  const canRespond = open && !mine && !dispute.respondentStatement;
  const wanted = outcomeLabel(dispute.desiredOutcome);

  const pickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    addEvidence.mutate(
      { files },
      {
        onSuccess: () => toast.success("Filed."),
        onError: (error) =>
          toast.error(
            error instanceof Error ? error.message : "We couldn't file that.",
          ),
      },
    );
  };

  const sendStatement = () => {
    respond.mutate(statement.trim(), {
      onSuccess: () => {
        toast.success("Your response is on the case.");
        setReplying(false);
        setStatement("");
      },
      onError: (error) =>
        toast.error(
          error instanceof Error ? error.message : "We couldn't send that response.",
        ),
    });
  };

  return (
    <section
      className={cn(
        "mt-3 rounded-2xl border p-4",
        open ? "border-danger/30 bg-danger-soft" : "border-line bg-surface-muted",
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          <ScaleIcon className={cn("size-4", open ? "text-danger" : "text-muted")} aria-hidden />
          {open ? "Under dispute" : dispute.status === "withdrawn" ? "Dispute withdrawn" : "Dispute settled"}
        </h3>
        <span className="text-xs text-muted">{dispute.reference}</span>
      </div>

      {/* --- What the claimant says --- */}
      <div className="mt-3">
        <p className="text-xs font-semibold">
          {mine ? "You said" : viewer === "provider" ? "The customer says" : "The provider says"} ·{" "}
          <span className="font-normal text-muted">{reasonLabel(dispute.reasonCode)}</span>
        </p>
        <p className="mt-1 whitespace-pre-line text-sm leading-6">{dispute.description}</p>
        {wanted && (
          <p className="mt-1.5 text-xs text-muted">
            Asking for: <span className="font-medium text-foreground">{wanted}</span>
          </p>
        )}
        <EvidenceGrid
          evidence={dispute.evidence.filter((e) => e.actorRole === dispute.raisedByRole)}
          viewer={viewer}
        />
      </div>

      {/* --- The reply --- */}
      <div className="mt-4 border-t border-line/60 pt-3">
        {dispute.respondentStatement ? (
          <>
            <p className="text-xs font-semibold">
              {mine ? "They replied" : "You replied"}
              {dispute.respondentRespondedAt && (
                <span className="font-normal text-muted">
                  {" "}
                  · {formatDateTime(dispute.respondentRespondedAt)}
                </span>
              )}
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-6">
              {dispute.respondentStatement}
            </p>
            <EvidenceGrid
              evidence={dispute.evidence.filter(
                (e) => e.actorRole !== dispute.raisedByRole && e.actorRole !== "admin",
              )}
              viewer={viewer}
            />
          </>
        ) : canRespond ? (
          <>
            {!replying ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm text-muted">
                  ODOS has one side of this so far. Your account of the work matters.
                </p>
                <Button type="button" size="sm" onClick={() => setReplying(true)}>
                  <MessageSquareReply className="size-4" aria-hidden />
                  Respond
                </Button>
              </div>
            ) : (
              <div>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">
                    What actually happened?
                  </span>
                  <textarea
                    className={cn(inputClass, "h-24 resize-y py-2.5")}
                    maxLength={4000}
                    value={statement}
                    onChange={(event) => setStatement(event.target.value)}
                    placeholder="What was agreed, what you did, and when. Attach photos of the finished work if you have them."
                    autoFocus
                  />
                  <span className="mt-1 block text-xs text-muted">
                    {statement.trim().length < MIN_STATEMENT
                      ? `At least ${MIN_STATEMENT} characters.`
                      : `${statement.trim().length} characters.`}
                  </span>
                </label>
                <div className="mt-2 flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={sendStatement}
                    disabled={respond.isPending || statement.trim().length < MIN_STATEMENT}
                  >
                    {respond.isPending ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                        Sending…
                      </>
                    ) : (
                      "Send response"
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setReplying(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : open ? (
          <p className="text-sm text-muted">
            {mine
              ? "Waiting for their response. ODOS will review it either way."
              : "No response filed."}
          </p>
        ) : null}
      </div>

      {/* --- How it was settled --- */}
      {dispute.status === "resolved" && (
        <div className="mt-4 rounded-xl border border-line bg-surface p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <ShieldCheck className="size-4 text-success" aria-hidden />
            {dispute.resolution === "completed"
              ? "Settled in the provider's favour"
              : "Settled in the customer's favour"}
            {dispute.resolvedAt && (
              <span className="font-normal text-muted">
                · {formatDateTime(dispute.resolvedAt)}
              </span>
            )}
          </p>
          <p className="mt-1 text-sm leading-6 text-muted">
            {dispute.resolution === "completed"
              ? "The payment has been released to the provider."
              : "The payment is being returned to the customer."}
          </p>
          {dispute.resolutionNote && (
            <p className="mt-1.5 whitespace-pre-line text-xs leading-5 text-muted">
              {dispute.resolutionNote}
            </p>
          )}
        </div>
      )}

      {/* --- Adding evidence --- */}
      {open && (
        <div className="mt-3">
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={ACCEPT}
            className="sr-only"
            onChange={pickFiles}
            aria-label="File evidence"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => fileInput.current?.click()}
            disabled={addEvidence.isPending}
          >
            {addEvidence.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Filing…
              </>
            ) : (
              <>
                <Paperclip className="size-4" aria-hidden />
                Add evidence
              </>
            )}
          </Button>
        </div>
      )}
    </section>
  );
}

export type { BookingDispute };
