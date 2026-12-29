"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import { LocateFixed, MapPin as PinIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrentLocation } from "@/hooks/use-current-location";
import { isInGhana, mapStart, pinAdvice, type MapPin } from "@/libs/map-pin";
import { webglWorks } from "@/libs/webgl";
import type { PinMapProps } from "./pin-map-canvas";

/** The map library is fetched only once someone asks for the map. */
function PinMap(props: PinMapProps) {
  const [Canvas, setCanvas] = useState<ComponentType<PinMapProps> | null>(null);
  const { onFail } = props;
  useEffect(() => {
    let current = true;
    const load = webglWorks() ? import("./pin-map-canvas") : Promise.reject(new Error("WebGL is not available"));
    load.then(
      (module) => current && setCanvas(() => module.PinMapCanvas),
      () => current && onFail(),
    );
    return () => {
      current = false;
    };
  }, [onFail]);
  return Canvas ? <Canvas {...props} /> : <div className="size-full animate-pulse bg-surface-muted" />;
}

/**
 * Where the order should go, on a map: from the shopper's own position, or by tapping the spot.
 * Optional, unless the delivery price is worked out from it.
 */
export function PinPicker({
  value,
  onChange,
  region,
  city,
  required = false,
  removable = true,
}: {
  value: MapPin | null;
  onChange: (pin: MapPin | null) => void;
  /** The address's region and town, which is where the map opens. */
  region: string;
  city?: string;
  /** The delivery price waits for this pin. */
  required?: boolean;
  removable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [abroad, setAbroad] = useState(false);
  const failMap = useCallback(() => setMapFailed(true), []);

  const place = (pin: MapPin) => {
    setAbroad(!isInGhana(pin));
    if (isInGhana(pin)) onChange(pin);
  };
  const { locate, locating, error } = useCurrentLocation((pin) => {
    setOpen(true);
    place(pin);
  });

  const locateButton = (
    <Button variant="outline" onClick={locate} disabled={locating}>
      <LocateFixed className="size-4" aria-hidden />
      {locating ? "Finding you…" : "Use my current location"}
    </Button>
  );
  const problem = error ?? (abroad ? "That spot is outside Ghana. Choose one closer to your address." : null);

  if (!open) {
    return (
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-medium">
          <PinIcon className="size-4 shrink-0 text-accent" aria-hidden />
          {value ? "Your address is pinned on the map" : "Put your address on the map"}
        </p>
        <p className="mt-1 text-sm leading-6 text-muted">
          {value
            ? "The rider gets directions straight to it."
            : required
              ? "The delivery price depends on how far you are from the shop. Use your current location only if you're where the order should go."
              : "Optional. The rider gets directions to your door. Use your current location only if you're where the order should go."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!value && locateButton}
          <Button variant="outline" onClick={() => setOpen(true)}>
            {value ? "See or move the pin" : "Choose on the map"}
          </Button>
        </div>
        {problem && <p role="alert" className="mt-2 text-sm text-danger">{problem}</p>}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {mapFailed ? (
        <p className="rounded-lg bg-surface-muted p-4 text-sm leading-6">
          {value
            ? "The map couldn't load, but we have your location and the rider will get it."
            : required
              ? "The map couldn't load. Try again, or use your current location if you're where the order should go."
              : "The map couldn't load. Use your current location, or carry on with your written address."}
        </p>
      ) : (
        <div className="h-72 overflow-hidden rounded-xl border border-line sm:h-80">
          <PinMap pin={value} start={mapStart(region, city)} onMove={place} onFail={failMap} />
        </div>
      )}
      {!mapFailed && (
        <p className="mt-3 text-sm leading-6" role="status">
          {value ? pinAdvice(value) : "Zoom in and tap your building to put the pin there."}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {locateButton}
        {mapFailed && (
          <Button variant="outline" onClick={() => setMapFailed(false)}>
            Try the map again
          </Button>
        )}
        {value && removable && (
          <Button
            variant="outline"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
          >
            Remove pin
          </Button>
        )}
      </div>
      {problem && <p role="alert" className="mt-2 text-sm text-danger">{problem}</p>}
    </div>
  );
}
