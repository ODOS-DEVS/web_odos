"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { CalendarOff, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { formatDate } from "@/libs/format";
import {
  useAddAvailabilityException,
  useAvailabilityExceptions,
  useRemoveAvailabilityException,
  useSaveAvailability,
  useServiceAvailability,
} from "@/hooks/use-services";
import { WEEKDAY_LABELS, type AvailabilityRule } from "@/types/services";

/** The dates already closed, each with a way to open it again. */
function ClosedDates({ serviceId }: { serviceId: string }) {
  const dates = useAvailabilityExceptions(serviceId);
  const remove = useRemoveAvailabilityException();
  const closed = dates.data?.filter((d) => !d.isAvailable) ?? [];

  if (dates.isError) return <p className="mt-4 text-xs text-muted">We couldn&apos;t load the dates you&apos;ve closed.</p>;
  if (!closed.length) return null;
  return (
    <ul className="mt-4 divide-y divide-line border-t border-line" aria-label="Closed dates">
      {closed.map((d) => {
        const day = formatDate(d.exceptionDate);
        return (
          <li key={d.id} className="flex items-center gap-3 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{day}</p>
              {(d.note || d.everyService) && (
                <p className="text-xs break-words text-muted">{[d.note, d.everyService && "All your services"].filter(Boolean).join(". ")}</p>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-11 sm:h-9"
              aria-label={`Open ${day} again`}
              disabled={remove.isPending && remove.variables === d.id}
              onClick={() =>
                remove.mutate(d.id, {
                  onSuccess: () => toast.success("Date open again"),
                  onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't open that date."),
                })
              }
            >
              Open again
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

/** A sensible starting window for a day a provider has just switched on. */
const DEFAULT_WINDOW = { startTime: "09:00", endTime: "17:00" };

/**
 * The weekly availability pattern for one service.
 *
 * The API replaces the whole week on save rather than diffing rows — deliberately, so a
 * half-applied week can't leave a provider open on a day they closed. That means this editor
 * must always submit the complete picture, which is why it loads the existing rules first and
 * refuses to save before they arrive.
 */
export function AvailabilityEditor({
  serviceId,
  title,
  onDone,
}: {
  serviceId: string;
  title: string;
  /** Optional close control in the header. The row's Hours button still toggles it too. */
  onDone?: () => void;
}) {
  const existing = useServiceAvailability(serviceId);
  const save = useSaveAvailability();
  const addException = useAddAvailabilityException();

  // `null` means "untouched, show whatever loaded". Deriving the working week this way instead of
  // copying the query into state inside an effect avoids a cascading render, and means a slow
  // response can never overwrite edits the provider has already started making.
  const [edited, setEdited] = useState<AvailabilityRule[] | null>(null);
  const [closureDate, setClosureDate] = useState("");
  const [closureNote, setClosureNote] = useState("");

  const working = edited ?? existing.data ?? [];
  const loaded = edited !== null || existing.data !== undefined;

  /** Every edit works from the week currently on screen, loaded or not. */
  const setRules = useCallback(
    (update: (prev: AvailabilityRule[]) => AvailabilityRule[]) =>
      setEdited((prev) => update(prev ?? existing.data ?? [])),
    [existing.data],
  );
  const forDay = (weekday: number) => working.filter((r) => r.weekday === weekday);

  const setDayOpen = (weekday: number, open: boolean) =>
    setRules((prev) => {
      const base = prev;
      if (!open) return base.filter((r) => r.weekday !== weekday);
      if (base.some((r) => r.weekday === weekday)) return base;
      return [...base, { weekday, ...DEFAULT_WINDOW }];
    });

  const updateWindow = (weekday: number, index: number, patch: Partial<AvailabilityRule>) =>
    setRules((prev) => {
      const base = [...prev];
      const positions = base.map((r, i) => (r.weekday === weekday ? i : -1)).filter((i) => i >= 0);
      const target = positions[index];
      if (target === undefined) return base;
      base[target] = { ...base[target], ...patch };
      return base;
    });

  const addWindow = (weekday: number) =>
    setRules((prev) => [...prev, { weekday, ...DEFAULT_WINDOW }]);

  const removeWindow = (weekday: number, index: number) =>
    setRules((prev) => {
      const base = [...prev];
      const positions = base.map((r, i) => (r.weekday === weekday ? i : -1)).filter((i) => i >= 0);
      const target = positions[index];
      if (target === undefined) return base;
      base.splice(target, 1);
      return base;
    });

  const invalid = working.find((r) => r.startTime >= r.endTime);

  if (existing.isError) {
    return (
      <Panel>
        <PanelHeader title="Availability" />
        <p role="alert" className="px-4 py-6 text-sm text-muted sm:px-5">
          We couldn&apos;t load this service&apos;s hours, so saving is disabled — writing now would replace a
          pattern we can&apos;t see.
        </p>
      </Panel>
    );
  }

  return (
    <Panel>
      <PanelHeader
        title={`Availability — ${title}`}
        action={
          onDone ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="-my-1 size-11 shrink-0 sm:size-9"
              onClick={onDone}
              aria-label="Close hours"
            >
              <X className="size-4" aria-hidden />
            </Button>
          ) : undefined
        }
      />

      {!loaded ? (
        <p role="status" className="flex items-center gap-2 px-4 py-6 text-sm text-muted sm:px-5">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Loading your current hours…
        </p>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {WEEKDAY_LABELS.map((label, weekday) => {
              const windows = forDay(weekday);
              const open = windows.length > 0;
              return (
                <li key={label} className="px-4 py-3 sm:px-5 sm:py-4">
                  {/* Phones: the day and its switch on one line, its hours
                      underneath at full width. From `sm` they sit side by side. */}
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-2 sm:flex-nowrap">
                    <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 text-sm font-medium sm:min-h-9 sm:w-36">
                      <input
                        type="checkbox"
                        checked={open}
                        onChange={(event) => setDayOpen(weekday, event.target.checked)}
                        className="size-5 accent-[var(--accent)] sm:size-4"
                      />
                      {label}
                    </label>

                    {!open ? (
                      <span className="flex min-h-11 items-center text-xs text-muted sm:min-h-9">Closed</span>
                    ) : (
                      <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-1">
                        {windows.map((window, index) => (
                          <div key={index} className="flex flex-wrap items-center gap-2">
                            <input
                              type="time"
                              value={window.startTime}
                              aria-label={`${label} window ${index + 1} opens`}
                              onChange={(event) => updateWindow(weekday, index, { startTime: event.target.value })}
                              className={cn(
                                inputClass,
                                "h-11 w-auto min-w-0 flex-1 px-3 sm:h-9 sm:w-32 sm:flex-none",
                                window.startTime >= window.endTime && "border-danger",
                              )}
                            />
                            <span className="text-xs text-muted">to</span>
                            <input
                              type="time"
                              value={window.endTime}
                              aria-label={`${label} window ${index + 1} closes`}
                              onChange={(event) => updateWindow(weekday, index, { endTime: event.target.value })}
                              className={cn(
                                inputClass,
                                "h-11 w-auto min-w-0 flex-1 px-3 sm:h-9 sm:w-32 sm:flex-none",
                                window.startTime >= window.endTime && "border-danger",
                              )}
                            />
                            {windows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeWindow(weekday, index)}
                                aria-label={`Remove ${label} window ${index + 1}`}
                                className="press grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:size-8"
                              >
                                <X className="size-4 sm:size-3.5" aria-hidden />
                              </button>
                            )}
                            {window.startTime >= window.endTime && (
                              <span role="alert" className="w-full text-xs text-danger sm:w-auto">
                                End must be after start
                              </span>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => addWindow(weekday)}
                          className="press inline-flex min-h-11 w-fit items-center gap-1 rounded-lg text-sm font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:min-h-8 sm:text-xs"
                        >
                          <Plus className="size-3.5" aria-hidden />
                          Add another window
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Seven days of hours run several screens on a phone, so the save
              stays pinned to the bottom there; from `sm` it is the panel's
              ordinary footer. */}
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:bg-transparent sm:px-5 sm:py-4 sm:backdrop-blur-none">
            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={save.isPending || Boolean(invalid)}
              onClick={() =>
                save.mutate(
                  { serviceId, rules: working },
                  {
                    onSuccess: () => toast.success("Availability saved"),
                    onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't save your hours."),
                  },
                )
              }
            >
              {save.isPending ? "Saving…" : "Save the week"}
            </Button>
            {invalid && <p className="text-xs text-danger">Fix the highlighted times first.</p>}
            <p className="hidden text-xs text-muted sm:block">
              Saving replaces the whole week, so what you see here is exactly what customers get offered.
            </p>
          </div>

          <p className="px-4 pt-3 text-xs text-muted sm:hidden">
            Saving replaces the whole week, so what you see here is exactly what customers get offered.
          </p>

          <div className="border-t border-line px-4 py-4 sm:px-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <CalendarOff className="size-4 text-muted" aria-hidden />
              Close a specific date
            </h4>
            <p className="mt-1 text-xs text-muted">
              A holiday or a day off, without changing your normal week.
            </p>
            <form
              className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!closureDate) return;
                addException.mutate(
                  {
                    serviceId,
                    exception: { exceptionDate: closureDate, isAvailable: false, note: closureNote.trim() || null },
                  },
                  {
                    onSuccess: () => {
                      toast.success("Date closed");
                      setClosureDate("");
                      setClosureNote("");
                    },
                    onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't close that date."),
                  },
                );
              }}
            >
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium">Date</span>
                <input
                  type="date"
                  value={closureDate}
                  onChange={(event) => setClosureDate(event.target.value)}
                  className={cn(inputClass, "h-11 sm:h-9 sm:w-40")}
                />
              </label>
              <label className="block min-w-0 sm:flex-1">
                <span className="mb-1.5 block text-xs font-medium">Reason (optional)</span>
                <input
                  value={closureNote}
                  onChange={(event) => setClosureNote(event.target.value)}
                  maxLength={255}
                  placeholder="Public holiday"
                  className={cn(inputClass, "h-11 sm:h-9")}
                />
              </label>
              <Button type="submit" variant="outline" className="w-full sm:w-auto" disabled={!closureDate || addException.isPending}>
                {addException.isPending ? "Saving…" : "Close it"}
              </Button>
            </form>
            <ClosedDates serviceId={serviceId} />
          </div>
        </>
      )}
    </Panel>
  );
}
