"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { House, Minus, Plus } from "lucide-react";
import { Map as MapView, Marker, setWorkerUrl } from "maplibre-gl";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/libs/cn";
import { movePin, type MapPin } from "@/libs/map-pin";
import { odosMapStyle } from "@/libs/map-style";
import type { LngLat } from "@/types/tracking";
import { MapCredit } from "./map-credit";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

const DOOR_ZOOM = 17;
const TOWN_ZOOM = 12;
const LOAD_TIMEOUT_MS = 15_000;
/** Metres for one press of an arrow key. */
const STEP = 10;

const KEYS: Record<string, [east: number, north: number]> = {
  ArrowUp: [0, STEP],
  ArrowDown: [0, -STEP],
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
};

const zoomButton =
  "press grid size-11 place-items-center rounded-lg border border-line bg-surface shadow-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

export type PinMapProps = {
  pin: MapPin | null;
  /** Where the map opens when there is no pin yet. */
  start: LngLat;
  onMove: (pin: MapPin) => void;
  onFail: () => void;
};

/** A street map with one pin: tap to place it, drag it, or nudge it with the arrow keys. */
export function PinMapCanvas({ pin, start, onMove, onFail }: PinMapProps) {
  const { theme } = useTheme();
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapView | null>(null);
  const marker = useRef<Marker | null>(null);
  const drawnTheme = useRef(theme);
  const [handle] = useState(() => document.createElement("div"));
  const [ready, setReady] = useState(false);

  const move = useEffectEvent((next: MapPin) => onMove(next));
  const fail = useEffectEvent(() => onFail());

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let view: MapView;
    try {
      view = new MapView({
        container,
        style: odosMapStyle(drawnTheme.current),
        center: pin ? [pin.longitude, pin.latitude] : start,
        zoom: pin ? DOOR_ZOOM : TOWN_ZOOM,
        minZoom: 6,
        maxZoom: 19,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        cooperativeGestures: true,
        locale: {
          "Map.Title": "Map for placing your delivery pin",
          "CooperativeGesturesHandler.WindowsHelpText": "Hold Ctrl and scroll to zoom the map",
          "CooperativeGesturesHandler.MacHelpText": "Hold ⌘ and scroll to zoom the map",
          "CooperativeGesturesHandler.MobileHelpText": "Use two fingers to move the map",
        },
      });
    } catch {
      fail();
      return;
    }
    view.touchZoomRotate.disableRotation();
    view.keyboard.disableRotation();
    map.current = view;
    const pinned = new Marker({ element: handle, anchor: "bottom", draggable: true });
    marker.current = pinned;
    pinned.on("dragend", () => {
      const { lng, lat } = pinned.getLngLat();
      move({ latitude: lat, longitude: lng });
    });
    view.on("click", ({ lngLat }) => move({ latitude: lngLat.lat, longitude: lngLat.lng }));

    const timeout = window.setTimeout(fail, LOAD_TIMEOUT_MS);
    let sawTile = false;
    view.on("sourcedata", (event) => {
      if (event.sourceId === "map" && event.tile?.hasData()) sawTile = true;
    });
    // "load" also fires when every tile failed, and nobody can find their door on an empty sheet.
    view.once("load", () => {
      window.clearTimeout(timeout);
      if (sawTile) setReady(true);
      else fail();
    });
    view.on("error", () => {});

    return () => {
      window.clearTimeout(timeout);
      map.current = null;
      marker.current = null;
      view.remove();
    };
    // The map is made once; the effects below apply what changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (drawnTheme.current === theme) return;
    drawnTheme.current = theme;
    map.current?.setStyle(odosMapStyle(theme));
  }, [theme]);

  const latitude = pin?.latitude;
  const longitude = pin?.longitude;
  useEffect(() => {
    const view = map.current;
    if (!view) return;
    if (latitude === undefined || longitude === undefined) {
      marker.current?.remove();
      return;
    }
    const at: LngLat = [longitude, latitude];
    marker.current?.setLngLat(at).addTo(view);
    const spot = view.project(at);
    const { clientWidth, clientHeight } = view.getContainer();
    const inView = spot.x > 40 && spot.x < clientWidth - 40 && spot.y > 60 && spot.y < clientHeight - 40;
    // Placed by hand, it is where they are already looking: leave the map still.
    if (inView && view.getZoom() >= 15) return;
    const camera = { center: at, zoom: Math.max(view.getZoom(), DOOR_ZOOM) };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) view.jumpTo(camera);
    else view.easeTo({ ...camera, duration: 700 });
  }, [latitude, longitude]);

  // Before there is a pin, the map follows the town chosen in the form.
  const [startLng, startLat] = start;
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current && latitude === undefined) map.current?.jumpTo({ center: [startLng, startLat], zoom: TOWN_ZOOM });
    opened.current = true;
    // Only a new town moves it: taking the pin off leaves the map where it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startLng, startLat]);

  const nudge = (event: KeyboardEvent) => {
    const by = KEYS[event.key];
    if (!by || !pin) return;
    event.preventDefault();
    event.stopPropagation();
    onMove(movePin(pin, ...by));
  };

  return (
    <div className="relative size-full overflow-hidden bg-surface-muted">
      <div ref={host} className={cn("live-map size-full transition-opacity duration-300", !ready && "opacity-0")} />
      {createPortal(
        <div
          role="application"
          tabIndex={0}
          aria-label="Delivery pin. Move it with the arrow keys."
          onKeyDown={nudge}
          className="flex cursor-grab flex-col items-center rounded-full outline-none active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <span className="grid size-12 place-items-center rounded-full border-[3px] border-surface bg-accent text-accent-foreground shadow-md">
            <House className="size-5" aria-hidden />
          </span>
          <span className="h-3 w-1 rounded-b-full bg-accent" aria-hidden />
        </div>,
        handle,
      )}
      <div className="absolute top-3 right-3 flex flex-col gap-2">
        <button type="button" className={zoomButton} aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
          <Plus className="size-5" aria-hidden />
        </button>
        <button type="button" className={zoomButton} aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
          <Minus className="size-5" aria-hidden />
        </button>
      </div>
      <MapCredit />
    </div>
  );
}
