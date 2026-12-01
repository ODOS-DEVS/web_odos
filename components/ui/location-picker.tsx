"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Crosshair, Loader2, MapPin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";
import {
  describePoint,
  mapboxAvailable,
  pointFromClick,
  searchPlaces,
  staticMapUrl,
  type PlaceResult,
} from "@/libs/mapbox";

export type PickedLocation = {
  latitude: number;
  longitude: number;
  formattedAddress: string | null;
  placeId: string | null;
  /** Offered to the form to fill in, never applied without the user accepting. */
  suggested: { area: string | null; city: string | null; region: string | null; street: string | null };
};

const MAP_ZOOM = 16;

/**
 * Find a real place, then correct it.
 *
 * Two rules shape this, both from how addresses actually work in Ghana:
 *
 * A search result is a *suggestion*, never a replacement. Mapbox's idea of an
 * address and the one a person wrote are often both right and not the same,
 * so confirming a pin offers its parts to the form rather than overwriting
 * what was typed.
 *
 * And the map is never required. Plenty of real addresses are not in any
 * geocoder, and plenty of people are on a connection that will not load a
 * map. Everything here is optional; the form it sits in saves fine without it.
 */
export function LocationPicker({
  value,
  onChange,
  onApplySuggestion,
}: {
  value: PickedLocation | null;
  onChange: (next: PickedLocation | null) => void;
  /** Called when the user explicitly accepts the matched address parts. */
  onApplySuggestion?: (suggested: PickedLocation["suggested"]) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const mapRef = useRef<HTMLButtonElement>(null);

  // Debounced, and the previous request is aborted — typing "East Legon"
  // should not leave eight searches racing to set the same state.
  useEffect(() => {
    const trimmed = query.trim();
    const controller = new AbortController();

    // Everything, including clearing, happens inside the timer. Setting state
    // synchronously in an effect body triggers a cascading render, which this
    // project's lint rejects — and the debounce wants to be the only path
    // that touches results anyway.
    const timer = setTimeout(() => {
      if (trimmed.length < 3) {
        setResults([]);
        setSearched(false);
        return;
      }
      setSearching(true);
      setError(null);
      searchPlaces(trimmed, controller.signal)
        .then((found) => {
          setResults(found);
          setSearched(true);
        })
        .catch(() => {
          // An aborted request is the expected outcome of typing another
          // letter, not a failure worth showing anyone.
          if (controller.signal.aborted) return;
          setError("We couldn't search just then. You can still type your address by hand.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 400);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  if (!mapboxAvailable()) {
    // No token configured: say so plainly rather than rendering a dead search
    // box. The surrounding form still works.
    return (
      <p className="rounded-xl bg-surface-muted px-4 py-3 text-xs leading-5 text-muted">
        Map search isn&apos;t available right now. Fill in the address fields below and add a landmark —
        that&apos;s enough for a rider to find you.
      </p>
    );
  }

  const choose = (place: PlaceResult) => {
    onChange({
      latitude: place.latitude,
      longitude: place.longitude,
      formattedAddress: place.name,
      placeId: place.id,
      suggested: { area: place.area, city: place.city, region: place.region, street: place.street },
    });
    setResults([]);
    setQuery("");
    setSearched(false);
  };

  const nudge = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!value || !adjusting) return;
    const box = event.currentTarget.getBoundingClientRect();
    const next = pointFromClick({
      centerLatitude: value.latitude,
      centerLongitude: value.longitude,
      zoom: MAP_ZOOM,
      offsetX: event.clientX - box.left,
      offsetY: event.clientY - box.top,
      displayWidth: box.width,
      displayHeight: box.height,
    });

    // Move the pin straight away; the description catches up. Waiting on a
    // network round trip before the pin moves makes the map feel broken.
    onChange({ ...value, ...next, placeId: null });
    const described = await describePoint(next.latitude, next.longitude).catch(() => null);
    if (described) {
      onChange({
        latitude: next.latitude,
        longitude: next.longitude,
        formattedAddress: described.name,
        placeId: null,
        suggested: {
          area: described.area,
          city: described.city,
          region: described.region,
          street: described.street,
        },
      });
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="locationSearch" className="mb-1.5 block text-sm font-medium">
          Find your location on the map
        </label>
        <p className="mb-2 text-xs text-muted">
          Optional. Search an area, street or landmark — it helps riders find you faster.
        </p>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="locationSearch"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="eg. East Legon, Accra"
            className={cn(inputClass, "pl-10 pr-10")}
          />
          {searching && (
            <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-hidden />
          )}
        </div>
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}

      {results.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {results.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                onClick={() => choose(place)}
                className="press flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-surface-muted"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0 text-sm">{place.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Nothing found is a normal outcome, not an error. Say what to do next. */}
      {searched && !searching && results.length === 0 && query.trim().length >= 3 && (
        <p className="rounded-xl bg-surface-muted px-4 py-3 text-xs leading-5 text-muted">
          We couldn&apos;t find “{query.trim()}”. Try a nearby landmark or main road — or skip the map and
          fill in the address fields below. A landmark alone is often enough.
        </p>
      )}

      {value && (
        <div className="overflow-hidden rounded-2xl border border-line">
          <button
            ref={mapRef}
            type="button"
            onClick={nudge}
            aria-label={adjusting ? "Tap the map to move the pin" : "Selected location"}
            className={cn("relative block w-full", adjusting ? "cursor-crosshair" : "cursor-default")}
          >
            {/* A plain <img>: this URL is generated per coordinate and would
                defeat next/image's optimiser cache for no benefit. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={staticMapUrl({ latitude: value.latitude, longitude: value.longitude, zoom: MAP_ZOOM })}
              alt={value.formattedAddress ?? "Selected location"}
              className="aspect-[2/1] w-full object-cover"
            />
            {adjusting && (
              <span className="absolute inset-x-0 bottom-0 bg-foreground/75 px-3 py-2 text-center text-xs text-background">
                Tap anywhere on the map to move the pin
              </span>
            )}
          </button>

          <div className="space-y-3 p-4">
            <p className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <span className="min-w-0">{value.formattedAddress ?? "Pin placed"}</span>
            </p>
            <p className="text-xs text-muted">
              {value.latitude.toFixed(5)}, {value.longitude.toFixed(5)}
            </p>

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setAdjusting((on) => !on)}>
                <Crosshair className="size-3.5" aria-hidden />
                {adjusting ? "Done adjusting" : "Adjust pin"}
              </Button>

              {onApplySuggestion && (
                <Button type="button" size="sm" variant="outline" onClick={() => onApplySuggestion(value.suggested)}>
                  Use these address details
                </Button>
              )}

              <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
                <X className="size-3.5" aria-hidden />
                Remove pin
              </Button>
            </div>

            {onApplySuggestion && (
              <p className="text-xs text-muted">
                Your typed address is kept as you wrote it. “Use these address details” only fills in
                anything you&apos;ve left blank.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
