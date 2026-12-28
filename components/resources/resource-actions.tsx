"use client";

import { useRouter } from "next/navigation";
import { Bookmark, Lock, Share2, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { ButtonLink } from "@/components/ui/button";
import { useSession } from "@/hooks/use-auth";
import { useResourceFeedback, useToggleBookmark } from "@/hooks/use-resources";
import { cn } from "@/libs/cn";
import type { ResolvedCta } from "@/libs/resource-cta";
import { resourceHref } from "@/libs/resource-format";
import { shareLink } from "@/libs/share";
import type { ResourceDetail } from "@/types/resources";

const pill =
  "press inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-sm font-medium transition-colors hover:border-foreground/40 disabled:opacity-60 pointer-coarse:h-11";

export function ShareButton({ resource }: { resource: ResourceDetail }) {
  return (
    <button
      type="button"
      className={pill}
      onClick={() => {
        shareLink(resource.title, resourceHref(resource.slug)).catch(() => toast.error("Couldn't copy the link"));
      }}
    >
      <Share2 className="size-4" aria-hidden />
      Share
    </button>
  );
}

/**
 * Save for later. Signed-out readers can do everything else on the page; only
 * this needs an account, so this is the only place that asks for one.
 */
export function SaveButton({ resource }: { resource: ResourceDetail }) {
  const session = useSession();
  const router = useRouter();
  const toggle = useToggleBookmark(resource.slug);
  const saved = Boolean(session) && resource.viewer.bookmarked === true;

  return (
    <button
      type="button"
      aria-pressed={saved}
      disabled={toggle.isPending}
      className={cn(pill, saved && "border-foreground/40 bg-surface-muted")}
      onClick={() => {
        if (!session) {
          toast("Sign in to save resources", {
            description: "Saved videos and guides follow you to any device.",
            action: {
              label: "Sign in",
              onClick: () => router.push(`/login?next=${encodeURIComponent(resourceHref(resource.slug))}`),
            },
          });
          return;
        }
        toggle.mutate(!saved, {
          onSuccess: () =>
            saved
              ? toast.success("Removed from saved")
              : toast.success("Saved", {
                  action: { label: "View saved", onClick: () => router.push("/resources/saved") },
                }),
          onError: () => toast.error(saved ? "Couldn't remove it. Try again." : "Couldn't save it. Try again."),
        });
      }}
    >
      <Bookmark className={cn("size-4", saved && "fill-current")} aria-hidden />
      {saved ? "Saved" : "Save"}
    </button>
  );
}

export function FeedbackPanel({ resource }: { resource: ResourceDetail }) {
  const { current, mutation } = useResourceFeedback(resource);
  const choice = (helpful: boolean) => {
    mutation.mutate(helpful, { onError: () => toast.error("That didn't send. Try again.") });
  };
  return (
    <section aria-labelledby="feedback-heading" className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
      <div>
        <h2 id="feedback-heading" className="text-base font-semibold">
          Was this helpful?
        </h2>
        <p className="mt-0.5 text-sm text-muted" aria-live="polite">
          {current === "helpful"
            ? "Thanks. Glad it helped."
            : current === "not_helpful"
              ? "Thanks for saying. Tell us below what was missing."
              : "Your answer helps us decide what to improve."}
        </p>
      </div>
      <div className="flex gap-2">
        {([true, false] as const).map((helpful) => {
          const active = current === (helpful ? "helpful" : "not_helpful");
          const Icon = helpful ? ThumbsUp : ThumbsDown;
          return (
            <button
              key={String(helpful)}
              type="button"
              aria-pressed={active}
              disabled={mutation.isPending}
              onClick={() => choice(helpful)}
              className={cn(pill, active && "border-foreground bg-foreground text-background hover:border-foreground")}
            >
              <Icon className={cn("size-4", active && "fill-current")} aria-hidden />
              {helpful ? "Yes" : "No"}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The resource's call to action, or the honest explanation of what it needs. */
export function CtaPanel({ cta, heading, className }: { cta: ResolvedCta; heading?: string; className?: string }) {
  if (cta.state === "open") {
    return (
      <div className={cn("flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line px-5 py-4", className)}>
        <p className="text-[15px] font-semibold">{heading ?? "Ready to try it?"}</p>
        <ButtonLink
          href={cta.href}
          variant="accent"
          {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {cta.label}
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line px-5 py-4", className)}>
      <div className="flex min-w-0 flex-1 gap-3">
        <Lock className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{cta.label}</p>
          <p className="mt-0.5 text-sm text-muted">{cta.reason}</p>
        </div>
      </div>
      <ButtonLink href={cta.action.href} variant="outline">
        {cta.action.label}
      </ButtonLink>
    </div>
  );
}
