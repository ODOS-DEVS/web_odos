"use client";

import { createPortal } from "react-dom";
import { type ChangeEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { useRequestQuotation } from "@/hooks/use-services";
import { quotationThreadService } from "@/services/services.service";
import { useSession } from "@/hooks/use-auth";
import { cn } from "@/libs/cn";
import { LOCATION_MODES } from "@/libs/service-bookings";
import { ApiError } from "@/services/http";
import type { ServiceDetail } from "@/types/services";

/** The API rejects a brief under ten characters, so the form says so up front. */
const MIN_BRIEF = 10;

/** Matches `MAX_QUOTATION_ATTACHMENTS` on the API. */
const MAX_PHOTOS = 12;

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,application/pdf";

/**
 * Asking a provider what a job would cost.
 *
 * Quote-priced services have no amount to charge, so they cannot go through
 * checkout. Until now the website sent these customers into the vendor chat
 * instead, which loses everything a quotation gives you: a tracked reference,
 * an expiry, and an accept button that turns the agreed figure into a booking
 * at that exact price. The mobile app already used the real flow; this is the
 * web half.
 *
 * Only the brief is required. Date and place are genuinely optional on the
 * API, and a provider can quote without them — asking for more than is needed
 * is how an enquiry form stops being filled in.
 *
 * Photographs are optional too, and are the single thing most likely to get an
 * accurate price back: "paint my living room" and a picture of the living room
 * are different requests. They upload after the quotation exists, because the
 * API hangs files off a thread rather than accepting them alongside the brief.
 */
export function RequestQuoteDialog({
  service,
  open,
  onClose,
}: {
  service: ServiceDetail;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const session = useSession();
  const request = useRequestQuotation();

  const [brief, setBrief] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [locationMode, setLocationMode] = useState("");
  const [locationCity, setLocationCity] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [budget, setBudget] = useState("");
  const [packageId, setPackageId] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  useScrollLockedEscape(open, onClose, dialogRef);

  // Only the modes this provider actually offers; a service that is online
  // only should not invite someone to ask for a home visit.
  const offered = LOCATION_MODES.filter(
    (mode) => service.locationModes.length === 0 || service.locationModes.includes(mode.value),
  );

  const trimmed = brief.trim();
  const busy = request.isPending || uploading;
  const canSubmit = !busy && trimmed.length >= MIN_BRIEF;

  const pickPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (picked.length === 0) return;

    setPhotos((current) => {
      const room = MAX_PHOTOS - current.length;
      if (room <= 0) {
        toast.error(`You can attach ${MAX_PHOTOS} files.`);
        return current;
      }
      if (picked.length > room) toast.info(`Only ${room} more will fit.`);
      return [...current, ...picked.slice(0, room)];
    });
  };

  const dropPhoto = (index: number) =>
    setPhotos((current) => current.filter((_, i) => i !== index));

  const submit = () => {
    if (!session) {
      router.push(`/login?next=/services/${service.id}`);
      return;
    }
    request.mutate(
      {
        serviceId: service.id,
        brief: trimmed,
        preferredDate: preferredDate || null,
        locationMode: locationMode || null,
        locationCity: locationCity.trim() || null,
        // Optional, and not a cap on the quote. A provider who knows the
        // budget can propose the job that fits it rather than guessing high
        // and losing the work.
        budgetAmount: budget ? Number(budget) : null,
        packageId: packageId || null,
      },
      {
        onSuccess: async (quotation) => {
          // The enquiry is already safely sent. A failed upload must not read
          // as a failed request, so it is reported as the lesser problem it is
          // and the customer is still taken to the thread, where they can try
          // again.
          if (photos.length > 0) {
            setUploading(true);
            try {
              await quotationThreadService.addAttachments(quotation.id, photos);
            } catch (error) {
              toast.error(
                error instanceof ApiError
                  ? `Request sent, but the photos didn't attach: ${error.message}`
                  : "Request sent, but the photos didn't attach. You can add them from the thread.",
              );
            } finally {
              setUploading(false);
            }
          }

          onClose();
          setBrief("");
          setPhotos([]);
          setBudget("");
          setPackageId("");
          toast.success(
            `Sent. ${service.provider?.name ?? "The provider"} will reply with a price — we'll keep it under ${quotation.reference} in your account.`,
          );
          router.push("/account?tab=quotes");
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "We couldn't send that request.",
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
        aria-labelledby="request-quote-heading"
        className="rise-in relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6"
      >
        <h2 id="request-quote-heading" className="text-lg font-semibold">
          Ask for a price
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">
          Tell {service.provider?.name ?? "the provider"} what you need. They&apos;ll send back a price you can accept or
          turn down — nothing is booked and nothing is charged until you accept.
        </p>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">What do you need done?</span>
            <textarea
              className={cn(inputClass, "h-28 resize-y py-3")}
              maxLength={4000}
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
              placeholder="The more detail you give, the more accurate the price. Size, condition, how many, anything unusual."
            />
            <span className="mt-1 block text-xs text-muted">
              {trimmed.length < MIN_BRIEF
                ? `At least ${MIN_BRIEF} characters — ${MIN_BRIEF - trimmed.length} to go.`
                : `${trimmed.length} characters.`}
            </span>
          </label>

          <div className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Photos of the job <span className="font-normal text-muted">(optional)</span>
            </span>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPT}
              className="sr-only"
              onChange={pickPhotos}
              aria-label="Add photos of the job"
            />
            {photos.length > 0 && (
              <ul className="mb-2 flex flex-wrap gap-2">
                {photos.map((photo, index) => (
                  <li
                    key={`${photo.name}-${index}`}
                    className="flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-muted py-1 pl-3 pr-1.5 text-xs"
                  >
                    <span className="truncate">{photo.name}</span>
                    <button
                      type="button"
                      onClick={() => dropPhoto(index)}
                      aria-label={`Remove ${photo.name}`}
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
              disabled={busy || photos.length >= MAX_PHOTOS}
            >
              <ImagePlus className="size-4" aria-hidden />
              {photos.length > 0 ? "Add more" : "Add photos"}
            </Button>
            <span className="mt-1 block text-xs text-muted">
              A photo gets you a far more accurate price than a description does.
            </span>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              When would you like it? <span className="font-normal text-muted">(optional)</span>
            </span>
            <input
              type="date"
              className={inputClass}
              value={preferredDate}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setPreferredDate(event.target.value)}
            />
          </label>

          {offered.length > 0 && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Where? <span className="font-normal text-muted">(optional)</span>
              </span>
              <select
                className={inputClass}
                value={locationMode}
                onChange={(event) => setLocationMode(event.target.value)}
              >
                <option value="">No preference</option>
                {offered.map((mode) => (
                  <option key={mode.value} value={mode.value}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Only worth asking once they've said someone is travelling. */}
          {(locationMode === "customer" || locationMode === "agreed") && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Which town or area? <span className="font-normal text-muted">(optional)</span>
              </span>
              <input
                className={inputClass}
                maxLength={120}
                value={locationCity}
                onChange={(event) => setLocationCity(event.target.value)}
                placeholder="e.g. Madina"
              />
              <span className="mt-1 block text-xs text-muted">
                Travel can change the price, so this helps them quote accurately.
              </span>
            </label>
          )}

          {service.packages.length > 0 && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Which package were you looking at?{" "}
                <span className="font-normal text-muted">(optional)</span>
              </span>
              <select
                className={inputClass}
                value={packageId}
                onChange={(event) => setPackageId(event.target.value)}
              >
                <option value="">Not sure yet</option>
                {service.packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-muted">
                {/* Named a "Standard" tier that most listings do not have.
                    The copy now points at whatever this provider actually
                    sells rather than inventing a package. */}
                Starting from one of their packages and describing the
                difference is a perfectly good brief.
              </span>
            </label>
          )}

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Your budget <span className="font-normal text-muted">(optional)</span>
            </span>
            <input
              className={inputClass}
              inputMode="decimal"
              value={budget}
              onChange={(event) =>
                setBudget(event.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1"))
              }
              placeholder="GH₵"
            />
            <span className="mt-1 block text-xs text-muted">
              Saying what you have often gets a better answer than not — they can shape the job
              around it, or tell you early that it can&apos;t be done for that.
            </span>
          </label>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Button type="button" size="lg" className="w-full" onClick={submit} disabled={!canSubmit}>
            {uploading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Attaching photos…
              </>
            ) : request.isPending ? (
              "Sending…"
            ) : session ? (
              "Send my request"
            ) : (
              "Log in to send"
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
