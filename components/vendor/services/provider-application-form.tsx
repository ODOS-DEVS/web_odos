"use client";

import { type FormEvent, useState } from "react";
import { Check, Loader2, MapPin, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { useApplyAsProvider, useServiceCategories } from "@/hooks/use-services";
import type { ProviderServicesState } from "@/types/services";

const inputClass =
  "min-h-11 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-base outline-none focus:border-foreground sm:text-sm";

/**
 * Where the work happens. The whole question for a service, and the thing a
 * customer wants answered before anything else.
 */
const LOCATION_MODES = [
  { value: "customer", label: "I travel to the customer" },
  { value: "provider", label: "They come to me" },
  { value: "remote", label: "Online" },
];

/** One per line, which is how people write a list when not asked to comma it. */
const splitLines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * The service-provider application.
 *
 * Short on purpose. This shop is already a vetted ODOS vendor — identity and
 * business registration were checked when they joined — so nothing here asks
 * for a Ghana Card or a certificate again. It collects only what is new: the
 * trades, how long, where they work, and evidence of the work itself.
 *
 * Pre-filled from whatever the store already holds, because a vendor
 * re-applying after a refusal — or answering a reviewer's request for one
 * more thing — should be correcting an answer, not retyping every one of
 * them. The answers travel on `ProviderServicesState` for exactly this.
 */
export function ProviderApplicationForm({
  state,
  onDone,
}: {
  state: ProviderServicesState;
  onDone?: () => void;
}) {
  const categories = useServiceCategories();
  const apply = useApplyAsProvider();
  const reapplying = Boolean(state.rejectionReason);
  const answeringRequest = state.verification === "changes_requested";

  // Pre-filled from what the store already holds. This is the whole reason
  // the answers travel on the provider state: a vendor asked for a clearer
  // certificate is correcting one field, and making them retype their trades,
  // coverage and credentials to do it is how the request gets ignored.
  const [form, setForm] = useState({
    headline: state.headline ?? "",
    bio: state.bio ?? "",
    yearsExperience: state.yearsExperience != null ? String(state.yearsExperience) : "",
    categoryIds: [...state.categoryIds] as string[],
    serviceAreas: state.serviceAreas.join("\n"),
    locationModes: [...state.locationModes] as string[],
    credentials: state.credentials.join("\n"),
  });
  const [error, setError] = useState<string | null>(null);
  // Shown beside the field they are about, not at the bottom of a long form
  // a phone user has scrolled away from.
  const [headlineError, setHeadlineError] = useState<string | null>(null);
  const [tradesError, setTradesError] = useState<string | null>(null);

  const set = (key: keyof typeof form, value: string | string[]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const toggle = (key: "categoryIds" | "locationModes", value: string) =>
    setForm((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }));

  // The trades, not the eight groups: nobody describes themselves as doing
  // "Home & Repairs". Parents are kept only as headings.
  const groups = (categories.data ?? []).filter((c) => !c.parentId);
  const tradesOf = (parentId: string) =>
    (categories.data ?? []).filter((c) => c.parentId === parentId);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setHeadlineError(null);
    setTradesError(null);

    if (form.headline.trim().length < 3) {
      setHeadlineError("Say in a line what work you do.");
      document.getElementById("provider-headline")?.focus();
      return;
    }
    if (form.categoryIds.length === 0) {
      setTradesError("Choose at least one trade, so we know what we're checking.");
      document.getElementById("provider-trades")?.scrollIntoView({ block: "center" });
      return;
    }

    apply.mutate(
      {
        headline: form.headline.trim(),
        bio: form.bio.trim() || null,
        yearsExperience: form.yearsExperience ? Number(form.yearsExperience) : null,
        categoryIds: form.categoryIds,
        serviceAreas: splitLines(form.serviceAreas),
        locationModes: form.locationModes,
        credentials: splitLines(form.credentials),
        // Carried through rather than cleared. Resubmitting to answer one
        // question must not silently delete the portfolio that was already
        // reviewed — the API replaces this list wholesale.
        portfolioUrls: state.portfolioUrls,
      },
      {
        onSuccess: () => {
          toast.success("Sent to ODOS. You can keep building your listings while you wait.");
          onDone?.();
        },
        onError: (e) =>
          setError(e instanceof Error ? e.message : "We couldn't send that application."),
      },
    );
  };

  return (
    <Panel>
      <PanelHeader
        title={
          answeringRequest
            ? "Update your application"
            : reapplying
              ? "Apply again"
              : "Apply to offer services"
        }
      />
      <form onSubmit={onSubmit} noValidate className="space-y-5 p-4 sm:p-5">
        {answeringRequest && state.changesRequested ? (
          <div className="rounded-lg border border-warning/30 bg-warning-soft p-3">
            <p className="text-xs font-semibold text-warning">ODOS asked for:</p>
            <p className="mt-1 whitespace-pre-line text-sm text-warning/90">
              {state.changesRequested}
            </p>
          </div>
        ) : null}
        <p className="text-sm text-muted">
          {answeringRequest
            ? "Your previous answers are below. Change what was asked for and send it again."
            : "You're already a checked ODOS vendor, so this is short — we only need to know about the work itself."}
        </p>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">What work do you do?</span>
          <input
            id="provider-headline"
            className={cn(inputClass, headlineError && "border-danger")}
            value={form.headline}
            aria-invalid={headlineError ? true : undefined}
            aria-describedby={headlineError ? "provider-headline-error" : undefined}
            onChange={(e) => {
              set("headline", e.target.value);
              if (headlineError) setHeadlineError(null);
            }}
            placeholder="Electrical installation and fault-finding"
            maxLength={160}
            autoComplete="off"
            required
          />
          {headlineError && (
            <span id="provider-headline-error" role="alert" className="mt-1.5 block text-xs text-danger">
              {headlineError}
            </span>
          )}
        </label>

        <fieldset
          id="provider-trades"
          className="block scroll-mt-20"
          aria-describedby={tradesError ? "provider-trades-error" : undefined}
        >
          <legend className="mb-1.5 block text-sm font-medium">
            Which trades? <span className="text-muted">Pick all that apply.</span>
          </legend>
          {categories.isPending ? (
            <p role="status" className="text-sm text-muted">Loading trades…</p>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => (
                <div key={group.id}>
                  <p className="mb-1.5 text-xs font-semibold text-muted">{group.title}</p>
                  <div className="flex flex-wrap gap-2">
                    {tradesOf(group.id).map((trade) => {
                      const on = form.categoryIds.includes(trade.id);
                      return (
                        <button
                          key={trade.id}
                          type="button"
                          onClick={() => {
                            toggle("categoryIds", trade.id);
                            if (tradesError) setTradesError(null);
                          }}
                          aria-pressed={on}
                          className={cn(
                            "press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm sm:min-h-9 sm:px-3",
                            on
                              ? "border-accent bg-accent text-accent-foreground font-medium"
                              : "border-line bg-surface hover:border-foreground",
                          )}
                        >
                          {on && <Check className="size-3.5" aria-hidden />}
                          {trade.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
          {tradesError && (
            <p id="provider-trades-error" role="alert" className="mt-2 text-xs text-danger">
              {tradesError}
            </p>
          )}
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">How long have you done this?</span>
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.yearsExperience}
              onChange={(e) => set("yearsExperience", e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="Years"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={2}
            />
          </label>

          <fieldset className="block">
            <legend className="mb-1.5 block text-sm font-medium">Where do you work?</legend>
            <div className="flex flex-wrap gap-2">
              {LOCATION_MODES.map((mode) => {
                const on = form.locationModes.includes(mode.value);
                return (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => toggle("locationModes", mode.value)}
                    aria-pressed={on}
                    className={cn(
                      "press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm sm:min-h-9 sm:px-3 sm:text-xs",
                      on
                        ? "border-accent bg-accent text-accent-foreground font-medium"
                        : "border-line bg-surface hover:border-foreground",
                    )}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            <MapPin className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
            Which areas do you cover?
          </span>
          <textarea
            className={cn(inputClass, "h-24 resize-y py-3")}
            value={form.serviceAreas}
            onChange={(e) => set("serviceAreas", e.target.value)}
            placeholder={"Spintex\nTema\nSakumono"}
          />
          <span className="mt-1 block text-xs text-muted">One place per line.</span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            Any certificates or training? <span className="text-muted">Optional.</span>
          </span>
          <textarea
            className={cn(inputClass, "h-20 resize-y py-3")}
            value={form.credentials}
            onChange={(e) => set("credentials", e.target.value)}
            placeholder={"NVTI Grade 1\nGhIE certified"}
          />
          <span className="mt-1 block text-xs text-muted">
            One per line. Only needed for trades that require one.
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            Anything else we should know? <span className="text-muted">Optional.</span>
          </span>
          <textarea
            className={cn(inputClass, "h-24 resize-y py-3")}
            value={form.bio}
            onChange={(e) => set("bio", e.target.value)}
            placeholder="Eleven years around Spintex and Tema, mostly homes and small offices."
            maxLength={2000}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
            {error}
          </p>
        )}

        {/* A long form on a phone: the send button stays reachable at the
            bottom of the screen. From `sm` it is an ordinary footer row. */}
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-0 sm:backdrop-blur-none">
          <Button type="submit" className="grow sm:grow-0" disabled={apply.isPending}>
            {apply.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Sending…
              </>
            ) : (
              <>
                <Wrench className="size-4" aria-hidden />
                {reapplying ? "Send it again" : "Send to ODOS"}
              </>
            )}
          </Button>
          {onDone && (
            <Button type="button" variant="outline" onClick={onDone} disabled={apply.isPending}>
              Cancel
            </Button>
          )}
          <span className="hidden text-xs text-muted sm:inline">
            You can keep building listings while this is checked.
          </span>
        </div>
      </form>
    </Panel>
  );
}
