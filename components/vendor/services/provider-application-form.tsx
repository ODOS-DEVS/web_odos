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
  "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-foreground";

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

    if (form.headline.trim().length < 3) {
      return setError("Say in a line what work you do.");
    }
    if (form.categoryIds.length === 0) {
      return setError("Choose at least one trade, so we know what we're checking.");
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
      <form onSubmit={onSubmit} className="space-y-5 p-5">
        {answeringRequest && state.changesRequested ? (
          <div className="rounded-xl border border-warning/30 bg-warning-soft p-3">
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
            className={inputClass}
            value={form.headline}
            onChange={(e) => set("headline", e.target.value)}
            placeholder="Electrical installation and fault-finding"
            maxLength={160}
            required
          />
        </label>

        <fieldset className="block">
          <legend className="mb-1.5 block text-sm font-medium">
            Which trades? <span className="text-muted">Pick all that apply.</span>
          </legend>
          {categories.isPending ? (
            <p className="text-sm text-muted">Loading trades…</p>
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
                          onClick={() => toggle("categoryIds", trade.id)}
                          aria-pressed={on}
                          className={cn(
                            "press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm",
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
                      "press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs",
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
          <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={apply.isPending}>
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
          <span className="text-xs text-muted">
            You can keep building listings while this is checked.
          </span>
        </div>
      </form>
    </Panel>
  );
}
