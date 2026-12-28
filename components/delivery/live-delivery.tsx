"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Maximize2, Phone, Star, X } from "lucide-react";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import type { TrackingState } from "@/hooks/use-delivery-tracking";
import { cn } from "@/libs/cn";
import type { DeliveryAudience } from "@/libs/delivery-status";
import { clockTime, describeTrack } from "@/libs/live-tracking";
import { vehicleLabel } from "@/libs/vendor-delivery";
import type { TrackedEvent, TrackedRoute } from "@/types/tracking";
import { LiveMap } from "./live-map";

/** Re-reads the clock now and then, so "last seen" keeps counting when no answer comes in. */
function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

/** The first answer can be a straight line while the road is still being worked out. */
const STRAIGHT_LINE_AFTER_MS = 8_000;

/** Holds a straight line back for a moment, so it doesn't flash up and turn into a road. */
function useSettledRoute(route: TrackedRoute | null): TrackedRoute | null {
  const approximate = Boolean(route?.approximate);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!approximate) return;
    const timer = window.setTimeout(() => setSettled(true), STRAIGHT_LINE_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      setSettled(false);
    };
  }, [approximate]);
  return approximate && !settled ? null : route;
}

/**
 * A rider on the move, for the shopper's order page and the seller's: the map, where the rider is
 * in words, who they are, and the handover code. On phones it can fill the screen.
 *
 * Only the step is a live region. The arrival time changes every few seconds and would talk over
 * everything else.
 */
export function LiveDelivery({
  audience,
  status: orderStatus,
  etaMinutes,
  tracking: { track: latest, fetchedAt },
  rider,
  storeName,
  code,
  children,
}: {
  audience: DeliveryAudience;
  /** The order's own copy of the step, used until tracking answers. */
  status: string;
  etaMinutes?: number | null;
  tracking: TrackingState;
  rider: { name: string | null; phone: string | null; vehicleType: string | null };
  storeName: string;
  code?: ReactNode;
  children?: ReactNode;
}) {
  const root = useRef<HTMLElement>(null);
  const [wantsFullScreen, setFullScreen] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const now = useNow(15_000);
  const route = useSettledRoute(latest?.route ?? null);
  const track = latest && { ...latest, route };
  const status = track?.status ?? orderStatus;
  const name = rider.name ?? track?.rider?.firstName ?? null;
  const view = describeTrack({ status, audience, track, riderName: name, storeName, etaMinutes, fetchedAt, now });

  const position = view.showMap ? track?.rider?.position : null;
  const fullScreen = wantsFullScreen && Boolean(position) && !mapFailed;
  const close = useCallback(() => setFullScreen(false), []);
  const onMapFail = useCallback(() => setMapFailed(true), []);
  useScrollLockedEscape(fullScreen, close, root);

  const vehicle = rider.vehicleType ?? track?.rider?.vehicleType ?? null;
  const rating = track?.rider?.rating ?? null;

  return (
    <section
      ref={root}
      aria-label="Live delivery"
      {...(fullScreen ? { role: "dialog", "aria-modal": true } : {})}
      className={cn(
        "min-w-0 bg-surface",
        fullScreen ? "fixed inset-0 z-50 flex h-dvh flex-col" : "relative border-b border-line",
      )}
    >
      {track && position && (
        <div
          className={cn(
            "relative print:hidden",
            fullScreen ? "min-h-0 flex-1" : "border-b border-line",
            !fullScreen && !mapFailed && "h-[clamp(18rem,52dvh,26rem)]",
          )}
        >
          <LiveMap
            label={`Live map of ${name ?? "the rider"}. The details are in the text after it.`}
            rider={position}
            heading={track.rider?.heading ?? null}
            vehicleType={vehicle}
            stale={view.stale}
            shop={track.shop}
            home={track.home}
            target={view.target}
            route={route}
            expanded={fullScreen}
            failed={mapFailed}
            onFail={onMapFail}
            onRetry={() => setMapFailed(false)}
          />
          {!mapFailed && (
            <button
              type="button"
              aria-label={fullScreen ? "Close the full-screen map" : "Open the map full screen"}
              onClick={() => setFullScreen(!fullScreen)}
              className={cn(
                "press absolute right-3 grid size-11 place-items-center rounded-lg border border-line bg-surface shadow-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                fullScreen ? "top-[calc(0.75rem+env(safe-area-inset-top))]" : "top-3 lg:hidden",
              )}
            >
              {fullScreen ? <X className="size-5" aria-hidden /> : <Maximize2 className="size-5" aria-hidden />}
            </button>
          )}
        </div>
      )}

      <div
        className={cn(
          "grid gap-x-8 gap-y-4 p-4 sm:p-5",
          code && "md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]",
          fullScreen && "max-h-[55dvh] overflow-y-auto overscroll-contain border-t border-line pb-[calc(1rem+env(safe-area-inset-bottom))]",
        )}
      >
        <div className="min-w-0 space-y-4">
          <div>
            <p className="text-xl font-semibold tracking-[-0.02em] break-words sm:text-2xl" role="status" aria-live="polite" aria-atomic="true">
              {view.headline}
            </p>
            {view.detail && (
              <p className={cn("mt-1 text-[15px]", view.stale ? "text-warning" : "font-medium text-accent")}>{view.detail}</p>
            )}
            {view.distance && <p className="mt-0.5 text-sm text-muted">{view.distance}</p>}
            {view.note && <p className="mt-1.5 max-w-[60ch] text-sm leading-6 text-foreground">{view.note}</p>}
            {view.suggestPin && (
              <Link
                href="/account?tab=address"
                className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline-offset-4 hover:underline"
              >
                Add a map pin to your address for next time
              </Link>
            )}
          </div>

          {(name || rider.phone) && (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line pt-3">
              <div className="min-w-0 text-sm">
                <p className="font-medium break-words">{name ?? "Your rider"}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
                  {vehicle && <span>{vehicleLabel(vehicle)}</span>}
                  {rating !== null && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Star className="size-3.5 fill-warning text-warning" aria-hidden />
                      <span className="sr-only">Rated </span>
                      {rating.toFixed(1)}
                    </span>
                  )}
                </p>
              </div>
              {rider.phone && (
                <a
                  href={`tel:${rider.phone.replace(/[^\d+]/g, "")}`}
                  aria-label={`Call ${name ?? "the rider"} on ${rider.phone}`}
                  className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  <Phone className="size-4 shrink-0" aria-hidden />
                  Call{name ? ` ${name}` : " rider"}
                </a>
              )}
            </div>
          )}
          {children}
        </div>

        {code && <div className="min-w-0 space-y-3">{code}</div>}

        {!fullScreen && track && track.timeline.length > 0 && <Steps events={track.timeline} />}
      </div>
    </section>
  );
}

function Steps({ events }: { events: TrackedEvent[] }) {
  return (
    <ol className="min-w-0 border-t border-line pt-4 md:col-span-full" aria-label="Delivery steps so far">
      {events.map((event, i) => {
        const latest = i === events.length - 1;
        return (
          <li key={`${event.status}-${event.at}`} className="relative flex gap-3 pb-3 text-sm last:pb-0">
            {!latest && <span className="absolute top-3 bottom-[-0.375rem] left-[0.21875rem] w-px bg-line" aria-hidden />}
            <span className={cn("relative mt-1.5 size-2 shrink-0 rounded-full", latest ? "bg-accent" : "bg-muted/50")} aria-hidden />
            <span className={cn("min-w-0 flex-1 break-words", latest ? "font-medium" : "text-foreground/80")}>{event.label}</span>
            <time dateTime={event.at} className="shrink-0 text-[13px] leading-5 text-muted tabular-nums">
              {clockTime(event.at)}
            </time>
          </li>
        );
      })}
    </ol>
  );
}
