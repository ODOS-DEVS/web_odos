"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Clock, FileUp, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUploadBusinessCertificate } from "@/hooks/use-vendor";
import { cn } from "@/libs/cn";

/** Matches `ALLOWED_DOCUMENT_CONTENT_TYPES` server-side. */
const ACCEPTED = ".pdf,image/jpeg,image/png,image/webp";
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Where a shop earns its verified badge.
 *
 * The badge means one specific thing — a person at ODOS read this business's
 * certificate and accepted it — which is why uploading does not grant it. The
 * copy says so plainly rather than implying the upload is the decision.
 *
 * The three limits are named up front. A vendor who discovers them one at a
 * time, as refusals, learns the same facts in the worst possible order: the
 * withdrawal limit especially, which otherwise surfaces at the moment they try
 * to take out money they have already earned.
 */
/**
 * Only the three fields it reads, rather than a whole profile type. Two
 * different store shapes reach this screen and the card cares about neither.
 */
export type VerificationState = {
  verificationStatus: "unverified" | "pending" | "verified";
  verifiedAt: string | null;
  hasBusinessCertificate: boolean;
};

export function StoreVerificationCard({ profile }: { profile: VerificationState }) {
  const upload = useUploadBusinessCertificate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const status = profile.verificationStatus;

  const submit = (file: File | null) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error(`That file is ${(file.size / 1024 / 1024).toFixed(1)}MB. The limit is 10MB.`);
      return;
    }
    upload.mutate(file, {
      onSuccess: () => toast.success("Certificate received — we'll review it shortly."),
      onError: (error) =>
        toast.error(error instanceof Error ? error.message : "We couldn't upload that file."),
    });
  };

  if (status === "verified") {
    return (
      <section className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success-soft text-success">
            <BadgeCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">Verified business</p>
            <p className="mt-0.5 text-sm text-muted">
              Shoppers see the verified badge on your shop
              {profile.verifiedAt
                ? ` — confirmed ${new Date(profile.verifiedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`
                : "."}
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="press mt-2 inline-flex min-h-11 items-center text-sm font-medium text-accent underline-offset-4 hover:underline sm:min-h-0 sm:mt-3"
            >
              Replace the certificate on file
            </button>
            <p className="mt-1 text-xs text-muted">
              Uploading a newer one keeps your badge while we read it.
            </p>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED}
          className="sr-only"
          onChange={(e) => submit(e.target.files?.[0] ?? null)}
        />
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            status === "pending" ? "bg-warning-soft text-warning" : "bg-surface-muted text-muted",
          )}
        >
          {status === "pending" ? (
            <Clock className="size-5" aria-hidden />
          ) : (
            <ShieldAlert className="size-5" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {status === "pending" ? "Certificate under review" : "Get your shop verified"}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {status === "pending"
              ? "We have your certificate and someone is reading it. Nothing else to do — we'll email you either way."
              : "Upload your business certificate and we'll check it. Verified shops carry a badge shoppers can see."}
          </p>

          {status !== "pending" && (
            <>
              <p className="mt-4 text-sm font-medium">Until you’re verified</p>
              <ul className="mt-1.5 space-y-1 text-sm text-muted">
                <li>Your shop has no verified badge.</li>
                <li>You can’t join campaigns or flash sales.</li>
                <li>
                  You can’t withdraw yet. Your earnings keep adding up and you can take out the
                  full amount once you’re verified.
                </li>
              </ul>
              <p className="mt-3 text-sm text-muted">
                Listing products and taking orders work normally throughout.
              </p>
            </>
          )}
        </div>
      </div>

      {status !== "pending" && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            submit(e.dataTransfer.files?.[0] ?? null);
          }}
          className={cn(
            "mt-5 rounded-xl border border-dashed p-4 text-center transition-colors sm:p-5",
            dragging ? "border-accent bg-accent-soft/40" : "border-line",
          )}
        >
          <FileUp className="mx-auto size-5 text-muted" aria-hidden />
          <p className="mt-2 text-sm">
            Drop your certificate here, or{" "}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="press -my-3 py-3 font-medium text-accent underline-offset-4 hover:underline"
            >
              choose a file
            </button>
          </p>
          <p className="mt-1 text-xs text-muted">PDF, JPG, PNG or WEBP, up to 10MB.</p>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED}
            className="sr-only"
            onChange={(e) => submit(e.target.files?.[0] ?? null)}
          />
          <p className="mt-3 text-sm text-muted empty:hidden" aria-live="polite">
            {upload.isPending ? "Uploading…" : ""}
          </p>
        </div>
      )}

      {status === "pending" && profile.hasBusinessCertificate && (
        <div className="mt-5">
          <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
            {upload.isPending ? "Uploading…" : "Replace the certificate"}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED}
            className="sr-only"
            onChange={(e) => submit(e.target.files?.[0] ?? null)}
          />
        </div>
      )}
    </section>
  );
}
