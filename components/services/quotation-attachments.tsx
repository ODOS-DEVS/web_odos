"use client";

import { type ChangeEvent, useRef, useState } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import {
  useAddQuotationAttachments,
  useRemoveQuotationAttachment,
} from "@/hooks/use-services";
import type { QuotationAttachment } from "@/types/services";

/** Matches `MAX_QUOTATION_ATTACHMENTS` on the API, so the form can say so. */
const MAX_ATTACHMENTS = 12;

/**
 * What the server's upload pipeline accepts. Stated here so the picker filters
 * rather than letting someone choose a file that is refused after uploading.
 * Voice notes are deliberately absent: the pipeline accepts them because chat
 * wants them, but a quotation is a written record support may read later.
 */
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,application/pdf";

const when = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * Files on a quotation thread.
 *
 * For work priced by enquiry the photograph *is* the brief — "paint my living
 * room" and a picture of the living room are different requests, and a
 * provider pricing the first is guessing at the ceiling height and how much
 * furniture has to move. Before this the conversation left ODOS for WhatsApp
 * at exactly the moment a price was being agreed.
 *
 * Both sides can attach, and each file says which side sent it: a provider's
 * sketch or materials list answers a question paragraphs cannot.
 */
export function QuotationAttachments({
  quotationId,
  attachments,
  viewer,
  canAttach,
}: {
  quotationId: string;
  attachments: QuotationAttachment[];
  /** Which side of the table this reader is on. */
  viewer: "customer" | "provider";
  /** False once the thread closes — a settled price keeps its evidence as-is. */
  canAttach: boolean;
}) {
  const add = useAddQuotationAttachments(quotationId);
  const remove = useRemoveQuotationAttachment(quotationId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const room = MAX_ATTACHMENTS - attachments.length;

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    // Reset immediately so picking the same file twice still fires onChange.
    event.target.value = "";
    if (picked.length === 0) return;

    if (room <= 0) {
      toast.error(`You can attach ${MAX_ATTACHMENTS} files. Remove one to add another.`);
      return;
    }

    // Trimmed rather than refused: the first files are still the ones they
    // meant to send, which is also what the API does with an overlong batch.
    const files = picked.slice(0, room);
    if (picked.length > files.length) {
      toast.info(`Only ${files.length} more ${files.length === 1 ? "file fits" : "files fit"}.`);
    }

    add.mutate(
      { files },
      {
        onSuccess: (created) =>
          toast.success(
            created.length === 1 ? "File attached" : `${created.length} files attached`,
          ),
        onError: (error) =>
          toast.error(
            error instanceof Error ? error.message : "We couldn't attach that file.",
          ),
      },
    );
  };

  const onRemove = (attachment: QuotationAttachment) => {
    setRemoving(attachment.id);
    remove.mutate(attachment.id, {
      onSettled: () => setRemoving(null),
      onError: (error) =>
        toast.error(
          error instanceof Error ? error.message : "We couldn't remove that file.",
        ),
    });
  };

  if (attachments.length === 0 && !canAttach) return null;

  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          Photos and files
          {attachments.length > 0 && (
            <span className="ml-1.5 font-normal text-muted">({attachments.length})</span>
          )}
        </h3>
        {canAttach && (
          <>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPT}
              className="sr-only"
              onChange={onPick}
              aria-label="Attach photos or files"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInput.current?.click()}
              disabled={add.isPending || room <= 0}
            >
              {add.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Uploading…
                </>
              ) : (
                <>
                  <Paperclip className="size-4" aria-hidden />
                  Attach
                </>
              )}
            </Button>
          </>
        )}
      </div>

      {attachments.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          {viewer === "customer"
            ? "A photo of the job gets you a far more accurate price than a description does."
            : "Attach a sketch, a materials list, or photos of similar work you have done."}
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {attachments.map((attachment) => {
            const mine = attachment.actorRole === viewer;
            const busy = removing === attachment.id;

            return (
              <li
                key={attachment.id}
                className={cn(
                  "group relative overflow-hidden rounded-xl border",
                  mine ? "border-foreground/25" : "border-line",
                )}
              >
                <a
                  href={attachment.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  {attachment.fileKind === "image" ? (
                    // `Media` rather than a bare next/image: it carries the
                    // owned-host check and the `unoptimized` handling the
                    // custom Cloudinary loader needs.
                    <Media
                      src={attachment.fileUrl}
                      alt={attachment.caption ?? "Attached photo"}
                      name={attachment.fileName ?? "Photo"}
                      sizes="(min-width: 640px) 12rem, 45vw"
                      className="aspect-square"
                    />
                  ) : (
                    <div className="grid aspect-square place-items-center bg-surface-muted p-3 text-center">
                      <div>
                        <FileText className="mx-auto size-7 text-muted" aria-hidden />
                        <p className="mt-1.5 line-clamp-2 break-all text-xs text-muted">
                          {attachment.fileName ?? "Document"}
                        </p>
                      </div>
                    </div>
                  )}
                </a>

                <div className="flex items-baseline justify-between gap-1.5 px-2 py-1.5">
                  <span className="truncate text-[11px] text-muted">
                    {mine ? "You" : viewer === "customer" ? "Them" : "Customer"} ·{" "}
                    {when(attachment.createdAt)}
                  </span>
                </div>

                {attachment.caption && (
                  <p className="px-2 pb-2 text-xs leading-5 text-muted">{attachment.caption}</p>
                )}

                {/* Only your own, and only while the thread is open — the API
                    enforces both; this just stops offering what it refuses. */}
                {mine && canAttach && (
                  <button
                    type="button"
                    onClick={() => onRemove(attachment)}
                    disabled={busy}
                    aria-label="Remove this file"
                    className="absolute right-1 top-1 grid size-10 place-items-center rounded-full bg-foreground/70 text-background transition-opacity focus-visible:opacity-100 sm:right-1.5 sm:top-1.5 sm:size-8 sm:opacity-0 sm:group-hover:opacity-100 pointer-coarse:opacity-100"
                  >
                    {busy ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    ) : (
                      <X className="size-3.5" aria-hidden />
                    )}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canAttach && room <= 0 && (
        <p className="mt-2 text-xs text-muted">
          That is the {MAX_ATTACHMENTS}-file limit. Remove one to add another.
        </p>
      )}
    </section>
  );
}
