"use client";

import { useId, useState, type FormEvent } from "react";
import { Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/vendor/vendor-ui";
import { useSaveVendorDeliverySettings } from "@/hooks/use-vendor-store";
import { cn } from "@/libs/cn";
import {
  FALLBACK_MINUTES_MAX,
  FALLBACK_MINUTES_MIN,
  deliveryModeNote,
  deliveryModeOptions,
  fallbackMinutesProblem,
} from "@/libs/vendor-delivery";
import type { VendorDeliveryMode, VendorDeliverySettings } from "@/types/vendor";

type Result = { kind: "saved" } | { kind: "error"; message: string } | null;

/**
 * "Who delivers your orders": own riders, ODOS riders, or both with the shop's riders first.
 * Saved on its own, separately from the rates form, so a refused mode change (422 when no
 * ODOS zone covers the shop) never blocks a price change and vice versa.
 */
export function DeliveryModePanel({ settings }: { settings: VendorDeliverySettings }) {
  const save = useSaveVendorDeliverySettings();
  const [draftMode, setDraftMode] = useState<VendorDeliveryMode | null>(null);
  const [draftMinutes, setDraftMinutes] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [showMinutesError, setShowMinutesError] = useState(false);
  const minutesId = useId();
  const groupName = useId();

  const mode = draftMode ?? settings.deliveryMode;
  const minutesRaw = draftMinutes ?? String(settings.hybridFallbackMinutes);
  const minutesProblem = mode === "hybrid" ? fallbackMinutesProblem(minutesRaw) : null;
  const minutesForCopy = minutesProblem ? settings.hybridFallbackMinutes : Number(minutesRaw);
  const options = deliveryModeOptions(minutesForCopy);
  const note = deliveryModeNote(mode, settings.activeRiderCount);

  const dirty =
    mode !== settings.deliveryMode ||
    (mode === "hybrid" && minutesRaw.trim() !== String(settings.hybridFallbackMinutes));

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setResult(null);
    if (minutesProblem) {
      setShowMinutesError(true);
      return;
    }
    save.mutate(
      {
        deliveryMode: mode,
        ...(mode === "hybrid" ? { hybridFallbackMinutes: Number(minutesRaw.trim()) } : {}),
      },
      {
        onSuccess: () => {
          setDraftMode(null);
          setDraftMinutes(null);
          setShowMinutesError(false);
          setResult({ kind: "saved" });
        },
        onError: (e) =>
          setResult({
            kind: "error",
            message: e instanceof Error && e.message ? e.message : "We couldn't change who delivers your orders. Try again.",
          }),
      },
    );
  };

  return (
    <Panel>
      <PanelHeader title="Who delivers your orders" />
      <form onSubmit={onSubmit} className="space-y-4 p-4 sm:p-5" noValidate>
        <fieldset>
          <legend className="sr-only">Who delivers your orders</legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {options.map((option) => {
              const unavailable = option.usesOdos && !settings.odosDeliveryAvailable;
              const selected = mode === option.value;
              const descriptionId = `${groupName}-${option.value}-desc`;
              return (
                <label
                  key={option.value}
                  className={cn(
                    "relative flex min-w-0 cursor-pointer flex-col gap-2 rounded-xl border p-4 transition-colors",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground",
                    selected ? "border-foreground bg-surface-muted/60" : "border-line hover:border-foreground/40",
                    unavailable && !selected && "cursor-not-allowed opacity-60 hover:border-line",
                  )}
                >
                  <input
                    type="radio"
                    name={groupName}
                    value={option.value}
                    checked={selected}
                    disabled={unavailable && !selected}
                    aria-describedby={descriptionId}
                    onChange={() => {
                      setDraftMode(option.value);
                      setResult(null);
                    }}
                    className="sr-only"
                  />
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-sm font-semibold">{option.title}</span>
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-full border",
                        selected ? "border-foreground bg-foreground text-background" : "border-line",
                      )}
                    >
                      {selected && <Check className="size-3" strokeWidth={3} />}
                    </span>
                  </span>
                  <span id={descriptionId} className="space-y-1.5 text-[13px] leading-5 text-muted">
                    <span className="block">{option.pickup}</span>
                    <span className="block">{option.pay}</span>
                    {unavailable && (
                      <span className="block font-medium text-foreground">ODOS riders don&apos;t cover your area yet.</span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {mode === "hybrid" && (
          <div className="max-w-xs">
            <label htmlFor={minutesId} className="mb-1.5 block text-sm font-medium">
              Minutes your riders get first
            </label>
            <div className="flex items-center gap-2">
              <input
                id={minutesId}
                className={cn(inputClass, "w-28", showMinutesError && minutesProblem && "border-danger focus:border-danger")}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={minutesRaw}
                aria-invalid={showMinutesError && minutesProblem ? true : undefined}
                aria-describedby={`${minutesId}-hint`}
                onChange={(e) => {
                  setDraftMinutes(e.target.value.replace(/[^0-9]/g, "").slice(0, 3));
                  setResult(null);
                }}
              />
              <span className="text-sm text-muted">minutes</span>
            </div>
            <p id={`${minutesId}-hint`} className={cn("mt-1 text-[13px] leading-5", showMinutesError && minutesProblem ? "text-danger" : "text-muted")}>
              {showMinutesError && minutesProblem
                ? minutesProblem
                : `Between ${FALLBACK_MINUTES_MIN} and ${FALLBACK_MINUTES_MAX}. After this, ODOS riders are offered the order.`}
            </p>
          </div>
        )}

        {note && (
          <p className="flex items-start gap-2 rounded-lg bg-surface-muted p-3 text-[13px] leading-5 text-foreground/80">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {note}
          </p>
        )}

        <p className="text-[13px] leading-5 text-muted">Changes apply to orders you mark ready from now on. Orders already on the way stay as they are.</p>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={!dirty || save.isPending} aria-busy={save.isPending || undefined}>
            {save.isPending ? "Saving…" : "Save delivery choice"}
          </Button>
          <div aria-live="polite" className="min-w-0 text-sm">
            {result?.kind === "saved" && <span className="text-success">Saved. New orders will follow this choice.</span>}
          </div>
        </div>
        {result?.kind === "error" && (
          <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm break-words text-danger">
            {result.message}
          </p>
        )}
      </form>
    </Panel>
  );
}
