"use client";

import { type FormEvent, useState } from "react";
import { GripVertical, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { DURATION_CHOICES, formatDuration } from "@/libs/service-duration";
import {
  useDeleteServiceAddon,
  useDeleteServicePackage,
  useSaveServiceAddon,
  useSaveServicePackage,
  useServiceAddons,
  useServicePackages,
} from "@/hooks/use-services";
import type { ServiceAddon, ServicePackage } from "@/types/services";
import { menuEditTriggersReview } from "@/libs/service-review";

const inputClass =
  "min-h-11 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-base outline-none focus:border-foreground sm:text-sm";

/**
 * The same list the customer reads it back from, so a provider choosing
 * "half a day" can never find their listing saying something else.
 */
const DURATIONS = DURATION_CHOICES;

const splitLines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Prices here are money, so decimals are allowed — unlike the old field. */
const moneyOnly = (value: string) => value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");

type PackageDraft = {
  id?: string;
  name: string;
  price: string;
  durationMinutes: number | null;
  inclusions: string;
  minQuantity: string;
};

const emptyPackage: PackageDraft = {
  name: "",
  price: "",
  durationMinutes: 60,
  inclusions: "",
  minQuantity: "1",
};

/**
 * The menu a provider sells from.
 *
 * For most trades here the packages *are* the pricing — a braider has a list,
 * not a rate — so this is where the real work of a listing happens. The
 * headline "From GH₵80" on the public page is derived from the cheapest
 * package, which is why nothing here asks a provider to state it twice.
 */
export function ServiceMenuEditor({
  serviceId,
  title,
  status,
  onDone,
}: {
  serviceId: string;
  title: string;
  /** The listing's status: on a live one, menu text edits go back to review (D18). */
  status?: string;
  onDone: () => void;
}) {
  const packages = useServicePackages(serviceId);
  const addons = useServiceAddons(serviceId);
  const savePackage = useSaveServicePackage(serviceId);
  const deletePackage = useDeleteServicePackage(serviceId);
  const saveAddon = useSaveServiceAddon(serviceId);
  const deleteAddon = useDeleteServiceAddon(serviceId);

  const [draft, setDraft] = useState<PackageDraft | null>(null);
  const [addonDraft, setAddonDraft] = useState<{ id?: string; name: string; price: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  // The extras form had no error line of its own: a failed extra wrote into
  // the package form's slot, which is not on screen unless a package is open.
  const [addonError, setAddonError] = useState<string | null>(null);
  // What the package said when its form opened, to tell whether this
  // save changes reviewed text (D18). null = a new one.
  const [draftBefore, setDraftBefore] = useState<{ name: string; inclusions: string[] } | null>(null);
  const packageToReview =
    draft !== null &&
    menuEditTriggersReview(status, draft.id ? draftBefore : null, { name: draft.name, inclusions: splitLines(draft.inclusions) });
  const addonToReview =
    // Extras are only ever added here, and a new one always counts.
    addonDraft !== null && menuEditTriggersReview(status, null, { name: addonDraft.name });
  const reviewNote =
    "This changes what shoppers read, so the listing goes back to ODOS for review and is off your storefront until it is approved. Price, duration and quantity changes go live straight away.";

  const rows = packages.data ?? [];
  const cheapest = rows.filter((p) => p.isActive).reduce<number | null>(
    (low, p) => (low === null || p.price < low ? p.price : low),
    null,
  );

  const editPackage = (row: ServicePackage) => {
    setDraftBefore({ name: row.name, inclusions: row.inclusions });
    setDraft({
      id: row.id,
      name: row.name,
      price: String(row.price),
      durationMinutes: row.durationMinutes,
      inclusions: row.inclusions.join("\n"),
      minQuantity: String(row.minQuantity),
    });
  };

  const submitPackage = (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    setError(null);
    if (draft.name.trim().length < 2) return setError("Give this package a name.");
    if (!draft.price) return setError("Set a price for this package.");

    savePackage.mutate(
      {
        id: draft.id,
        name: draft.name.trim(),
        description: null,
        price: Number(draft.price),
        durationMinutes: draft.durationMinutes,
        inclusions: splitLines(draft.inclusions),
        minQuantity: Math.max(1, Number(draft.minQuantity) || 1),
        isActive: true,
        sortOrder: rows.length,
      },
      {
        onSuccess: () => {
          toast.success(draft.id ? "Package updated" : "Package added");
          setDraft(null);
        },
        onError: (e) => setError(e instanceof Error ? e.message : "We couldn't save that."),
      },
    );
  };

  const submitAddon = (event: FormEvent) => {
    event.preventDefault();
    if (!addonDraft) return;
    setAddonError(null);
    if (addonDraft.name.trim().length < 2) return setAddonError("Give this extra a name.");

    saveAddon.mutate(
      {
        id: addonDraft.id,
        name: addonDraft.name.trim(),
        description: null,
        price: Number(addonDraft.price || 0),
        durationMinutes: 0,
        maxQuantity: 1,
        isActive: true,
        sortOrder: (addons.data ?? []).length,
      },
      {
        onSuccess: () => {
          toast.success("Extra saved");
          setAddonDraft(null);
        },
        onError: (e) => setAddonError(e instanceof Error ? e.message : "We couldn't save that."),
      },
    );
  };

  return (
    <Panel>
      <PanelHeader
        title={`What ${title} costs`}
        action={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1 size-11 shrink-0 sm:size-9"
            onClick={onDone}
            aria-label="Close prices"
          >
            <X className="size-4" aria-hidden />
          </Button>
        }
      />

      <div className="space-y-5 p-4 sm:p-5">
        <p className="text-sm text-muted">
          Add a line for each thing you offer and what it includes. Customers pick one when they
          book, and your listing shows{" "}
          <span className="font-medium text-foreground">
            {cheapest === null ? "a price once you add one" : `From ${formatMoney(cheapest)}`}
          </span>
          .
        </p>

        {packages.isPending ? (
          <p role="status" className="text-sm text-muted">Loading…</p>
        ) : rows.length === 0 && !draft ? (
          <div className="rounded-xl border border-dashed border-line p-6 text-center">
            <p className="text-sm font-medium">No packages yet</p>
            <p className="mt-1 text-sm text-muted">
              A braider might add “Knotless — medium, GH₵250”. A caterer, “Jollof and chicken,
              GH₵45 a plate, minimum 50”.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => (
              <li
                key={row.id}
                className={cn(
                  "flex flex-wrap items-start gap-x-3 gap-y-2 rounded-xl border border-line p-3.5 sm:flex-nowrap",
                  !row.isActive && "opacity-60",
                )}
              >
                <GripVertical className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="min-w-0 text-sm font-semibold break-words">{row.name}</span>
                    <span className="text-sm font-semibold tabular-nums">
                      {formatMoney(row.price)}
                      {row.minQuantity > 1 && (
                        <span className="ml-1 text-xs font-normal text-muted">
                          each, min {row.minQuantity}
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{formatDuration(row.durationMinutes)}</p>
                  {row.inclusions.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5">
                      {row.inclusions.map((item) => (
                        <li key={item} className="text-xs break-words text-muted">
                          • {item}
                        </li>
                      ))}
                    </ul>
                  )}
                  {!row.isActive && (
                    <p className="mt-1 text-xs text-warning">
                      Not offered — kept because a booking used it.
                    </p>
                  )}
                </div>
                <div className="flex w-full justify-end gap-2 sm:w-auto sm:shrink-0 sm:gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-11 grow sm:h-9 sm:grow-0 sm:border-transparent sm:bg-transparent"
                    aria-label={`Edit ${row.name}`}
                    onClick={() => editPackage(row)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11 sm:size-9"
                    aria-label={`Remove ${row.name}`}
                    disabled={deletePackage.isPending}
                    onClick={() =>
                      deletePackage.mutate(row.id, {
                        onSuccess: () => toast.success("Package removed"),
                        onError: (e) =>
                          toast.error(e instanceof Error ? e.message : "We couldn't remove that."),
                      })
                    }
                  >
                    <Trash2 className="size-4 sm:size-3.5" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {draft ? (
          <form onSubmit={submitPackage} className="space-y-4 rounded-xl border border-line p-3.5 sm:p-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">What is it called?</span>
              <input
                className={inputClass}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Knotless — medium"
                maxLength={140}
                autoComplete="off"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Price (GH₵)</span>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: moneyOnly(e.target.value) })}
                  placeholder="250"
                  autoComplete="off"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">How long does it take?</span>
                <select
                  className={inputClass}
                  value={draft.durationMinutes === null ? "" : String(draft.durationMinutes)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      durationMinutes: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                >
                  {DURATIONS.map((d) => (
                    <option key={d.label} value={d.minutes === null ? "" : String(d.minutes)}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">What does it include?</span>
              <textarea
                className={cn(inputClass, "h-24 resize-y py-3")}
                value={draft.inclusions}
                onChange={(e) => setDraft({ ...draft, inclusions: e.target.value })}
                placeholder={"Hair included\nWash before braiding\nEdge styling"}
              />
              <span className="mt-1 block text-xs text-muted">One line each.</span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Smallest order <span className="text-muted">Leave as 1 for most work.</span>
              </span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={draft.minQuantity}
                onChange={(e) =>
                  setDraft({ ...draft, minQuantity: e.target.value.replace(/[^0-9]/g, "") })
                }
                placeholder="1"
                pattern="[0-9]*"
                autoComplete="off"
              />
              <span className="mt-1 block text-xs text-muted">
                A caterer charging per plate might set 50.
              </span>
            </label>

            {packageToReview && (
              <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-foreground">
                {reviewNote}
              </p>
            )}

            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <Button type="submit" className="grow sm:grow-0" disabled={savePackage.isPending}>
                {savePackage.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Saving…
                  </>
                ) : packageToReview ? (
                  "Save and send for review"
                ) : (
                  "Save package"
                )}
              </Button>
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => setDraft({ ...emptyPackage })}
          >
            <Plus className="size-4" aria-hidden />
            Add a package
          </Button>
        )}

        <div className="border-t border-line pt-5">
          <h4 className="text-sm font-semibold">Extras</h4>
          <p className="mt-0.5 text-sm text-muted">
            Things a customer can add on top — a treatment, travel beyond your area.
          </p>

          {(addons.data ?? []).length > 0 && (
            <ul className="mt-3 space-y-2">
              {(addons.data ?? []).map((row: ServiceAddon) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line py-1 pr-1 pl-3.5"
                >
                  <span className="min-w-0 text-sm break-words sm:truncate">{row.name}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-medium tabular-nums">{formatMoney(row.price)}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11 sm:size-9"
                      aria-label={`Remove ${row.name}`}
                      disabled={deleteAddon.isPending}
                      onClick={() =>
                        deleteAddon.mutate(row.id, {
                          onSuccess: () => toast.success("Extra removed"),
                          onError: (e) =>
                            toast.error(e instanceof Error ? e.message : "We couldn't remove that."),
                        })
                      }
                    >
                      <Trash2 className="size-4 sm:size-3.5" aria-hidden />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {addonDraft ? (
            <form
              onSubmit={submitAddon}
              className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2"
            >
              <label className="block min-w-0 sm:flex-1">
                <span className="mb-1.5 block text-xs font-medium">Name</span>
                <input
                  className={cn(inputClass, addonError && "border-danger")}
                  value={addonDraft.name}
                  aria-invalid={addonError ? true : undefined}
                  aria-describedby={addonError ? "addon-error" : undefined}
                  onChange={(e) => setAddonDraft({ ...addonDraft, name: e.target.value })}
                  placeholder="Hair treatment"
                  autoComplete="off"
                />
              </label>
              <label className="block sm:w-28">
                <span className="mb-1.5 block text-xs font-medium">Price (GH₵)</span>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={addonDraft.price}
                  onChange={(e) =>
                    setAddonDraft({ ...addonDraft, price: moneyOnly(e.target.value) })
                  }
                  placeholder="60"
                  autoComplete="off"
                />
              </label>
              {addonError && (
                <p id="addon-error" role="alert" className="text-xs text-danger sm:order-last sm:basis-full">
                  {addonError}
                </p>
              )}
              {addonToReview && (
                <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-foreground sm:order-last sm:basis-full">
                  {reviewNote}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="submit" className="grow sm:grow-0" disabled={saveAddon.isPending}>
                  {addonToReview ? "Add and send for review" : "Add"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setAddonDraft(null);
                    setAddonError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-3 h-11 sm:h-9"
              onClick={() => setAddonDraft({ name: "", price: "" })}
            >
              <Plus className="size-4" aria-hidden />
              Add an extra
            </Button>
          )}
        </div>
      </div>
    </Panel>
  );
}
