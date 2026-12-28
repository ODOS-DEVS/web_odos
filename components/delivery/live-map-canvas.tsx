"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Map as MapView, Marker, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import { Bike, Car, Footprints, House, LocateFixed, Minus, Motorbike, Navigation2, Plus, Store, Truck } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/libs/cn";
import { alongPath, bearing, boundsOf, distanceMetres, pathBetween, shortestTurn } from "@/libs/map-motion";
import { ROUTE_SOURCE, odosMapStyle } from "@/libs/map-style";
import type { LngLat, TrackedRoute } from "@/types/tracking";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

/** A little longer than the poll, so the rider is still moving when the next position lands. */
const GLIDE_MS = 5_400;
/** Further than this between two positions means a gap in the signal, not a ride. */
const JUMP_METRES = 1_500;
/** Smaller moves are GPS noise and don't turn the rider round. */
const TURN_METRES = 6;
const ROUTE_REDRAW_MS = 250;
const LOAD_TIMEOUT_MS = 15_000;

const VEHICLE_ICONS = { on_foot: Footprints, bike: Bike, motorbike: Motorbike, car: Car, van: Truck } as const;

export type LiveMapProps = {
  /** Read out for the map itself; the text beside it carries the details. */
  label: string;
  rider: LngLat;
  heading: number | null;
  vehicleType: string | null;
  stale: boolean;
  shop: LngLat | null;
  home: LngLat | null;
  target: "shop" | "home";
  route: TrackedRoute | null;
  /** Full screen: the map takes one finger, since there is no page behind it to scroll. */
  expanded: boolean;
  onFail: () => void;
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Motion = {
  /** Where the rider is drawn, which trails the last reported position while gliding. */
  at: LngLat;
  angle: number;
  path: LngLat[];
  startedAt: number;
  frame: number;
  drawnAt: number;
};

type Pins = { rider: HTMLDivElement; shop: HTMLDivElement; home: HTMLDivElement };

const mapButton =
  "press grid size-11 place-items-center rounded-lg border border-line bg-surface text-foreground shadow-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

export function LiveMapCanvas(props: LiveMapProps) {
  const { rider, heading, vehicleType, stale, shop, home, target, route, expanded, label } = props;
  const { theme } = useTheme();
  const host = useRef<HTMLDivElement>(null);
  const nose = useRef<HTMLDivElement>(null);
  const map = useRef<MapView | null>(null);
  const markers = useRef<Record<keyof Pins, Marker> | null>(null);
  const motion = useRef<Motion | null>(null);
  const shownRoute = useRef<TrackedRoute | null>(null);
  const drawnTheme = useRef(theme);
  const [pins] = useState<Pins>(() => ({
    rider: document.createElement("div"),
    shop: document.createElement("div"),
    home: document.createElement("div"),
  }));
  const [ready, setReady] = useState(false);
  // Until someone moves the map themselves, it keeps the rider and their destination in view.
  const [following, setFollowing] = useState(true);

  const [riderLng, riderLat] = rider;
  const destination = target === "shop" ? shop : home;

  const drawRoute = useEffectEvent(() => {
    const source = map.current?.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined;
    const now = motion.current;
    if (!source || !now) return;
    const current = shownRoute.current;
    const ahead = current && !stale ? [...now.path, ...current.points] : [];
    source.setData({
      type: "FeatureCollection",
      features:
        current && ahead.length > 1
          ? [
              {
                type: "Feature",
                properties: { approximate: current.approximate },
                geometry: { type: "LineString", coordinates: ahead },
              },
            ]
          : [],
    });
    now.drawnAt = performance.now();
  });

  const place = useEffectEvent((at: LngLat, angle: number) => {
    markers.current?.rider.setLngLat(at);
    if (nose.current) nose.current.style.transform = `rotate(${angle}deg)`;
  });

  const frameTrip = useEffectEvent((animate: boolean, always: boolean) => {
    const view = map.current;
    if (!view) return;
    // With no pin to head for, the shop gives the rider's position some context.
    const other = destination ?? shop ?? home;
    const bounds = boundsOf([rider, ...(other ? [other] : []), ...(route && !stale ? route.points : [])]);
    if (!bounds) return;
    const { clientWidth, clientHeight } = view.getContainer();
    const side = Math.min(64, clientWidth / 6);
    const camera = view.cameraForBounds(bounds, {
      padding: { top: Math.min(72, clientHeight / 4), bottom: Math.min(56, clientHeight / 5), left: side, right: side },
      maxZoom: 16.5,
    });
    if (!camera?.center || camera.zoom === undefined) return;
    if (!always) {
      const spot = view.project(rider);
      const inView = spot.x > side / 2 && spot.x < clientWidth - side / 2 && spot.y > 48 && spot.y < clientHeight - 32;
      if (inView && Math.abs(view.getZoom() - camera.zoom) < 0.6) return;
    }
    if (animate && !reducedMotion()) view.easeTo({ center: camera.center, zoom: camera.zoom, duration: 900 });
    else view.jumpTo({ center: camera.center, zoom: camera.zoom });
  });

  const fail = useEffectEvent(() => props.onFail());

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let view: MapView;
    try {
      view = new MapView({
        container,
        style: odosMapStyle(drawnTheme.current),
        center: [riderLng, riderLat],
        zoom: 14,
        minZoom: 6,
        maxZoom: 18,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        cooperativeGestures: true,
        locale: {
          "Map.Title": label,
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
    markers.current = {
      rider: new Marker({ element: pins.rider, subpixelPositioning: true }),
      shop: new Marker({ element: pins.shop, anchor: "bottom" }),
      home: new Marker({ element: pins.home, anchor: "bottom" }),
    };

    const timeout = window.setTimeout(fail, LOAD_TIMEOUT_MS);
    let lost = 0;
    let sawTile = false;
    view.on("sourcedata", (event) => {
      if (event.sourceId === "map" && event.tile?.hasData()) sawTile = true;
    });
    // "load" also fires when every tile failed, which would leave a rider on an empty sheet.
    view.once("load", () => {
      window.clearTimeout(timeout);
      if (sawTile) setReady(true);
      else fail();
    });
    view.on("style.load", () => drawRoute());
    // Single tiles may fail on a weak connection without the map being unusable.
    view.on("error", () => {});
    view.on("movestart", (event) => {
      if (event.originalEvent) setFollowing(false);
    });
    view.on("webglcontextlost", () => {
      lost = window.setTimeout(fail, 5_000);
    });
    view.on("webglcontextrestored", () => window.clearTimeout(lost));

    return () => {
      window.clearTimeout(timeout);
      window.clearTimeout(lost);
      if (motion.current) cancelAnimationFrame(motion.current.frame);
      motion.current = null;
      map.current = null;
      markers.current = null;
      view.remove();
    };
    // The map is made once; everything that changes is applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (drawnTheme.current === theme) return;
    drawnTheme.current = theme;
    map.current?.setStyle(odosMapStyle(theme));
  }, [theme]);

  useEffect(() => {
    const view = map.current;
    if (!view) return;
    for (const [key, at] of [["shop", shop], ["home", home]] as const) {
      const marker = markers.current?.[key];
      if (at) marker?.setLngLat(at).addTo(view);
      else marker?.remove();
    }
  }, [shop, home]);

  // A new position: glide there along the road the rider was already on.
  useEffect(() => {
    const view = map.current;
    if (!view) return;
    const to: LngLat = [riderLng, riderLat];
    const previous = motion.current;

    if (previous) cancelAnimationFrame(previous.frame);
    const first = !previous;
    const moved = previous ? distanceMetres(previous.at, to) : 0;
    const glide = previous && moved > 1 && moved < JUMP_METRES && !stale && !reducedMotion();
    const path = glide ? pathBetween(shownRoute.current?.points ?? null, previous.at, to) : [to];
    const turned =
      heading ?? (previous && moved > TURN_METRES ? bearing(previous.at, to) : null) ?? (first && route ? bearing(to, route.points[1]) : null);
    const from = previous?.angle ?? turned ?? 0;
    shownRoute.current = route;

    const now: Motion = {
      at: glide ? previous.at : to,
      angle: glide ? from : (turned ?? from),
      path,
      startedAt: performance.now(),
      frame: 0,
      drawnAt: 0,
    };
    motion.current = now;
    place(now.at, now.angle);
    if (first) markers.current?.rider.addTo(view);
    drawRoute();
    if (!glide) return;

    const step = (time: number) => {
      const share = Math.min(1, Math.max(0, (time - now.startedAt) / GLIDE_MS));
      const { point, heading: along, rest } = alongPath(path, share);
      now.at = point;
      now.path = rest;
      const aim = along !== null && moved > TURN_METRES ? along : turned;
      // Ease into a turn rather than snapping round at every bend.
      if (aim !== null) now.angle += (shortestTurn(now.angle, aim) - now.angle) * 0.12;
      place(point, now.angle);
      if (time - now.drawnAt > ROUTE_REDRAW_MS || share === 1) drawRoute();
      if (share < 1) now.frame = requestAnimationFrame(step);
    };
    now.frame = requestAnimationFrame(step);
  }, [riderLng, riderLat, heading, route, stale]);

  const [framed, setFramed] = useState(target);
  if (framed !== target) {
    setFramed(target);
    setFollowing(true);
  }

  useEffect(() => {
    if (following) frameTrip(ready, true);
  }, [following, target, ready]);

  useEffect(() => {
    if (following && ready) frameTrip(true, false);
  }, [following, ready, riderLng, riderLat]);

  useEffect(() => {
    const view = map.current;
    if (!view) return;
    if (expanded) view.cooperativeGestures.disable();
    else view.cooperativeGestures.enable();
    view.resize();
    if (ready) frameTrip(false, true);
  }, [expanded, ready]);

  const Vehicle = VEHICLE_ICONS[vehicleType as keyof typeof VEHICLE_ICONS] ?? Navigation2;
  const arrowOnly = Vehicle === Navigation2;

  return (
    <div className="relative size-full overflow-hidden bg-surface-muted">
      {/* The library's stylesheet makes this element `relative`, so it is sized rather than inset. */}
      <div ref={host} className={cn("live-map size-full transition-opacity duration-300", !ready && "opacity-0")} />

      {createPortal(
        <div className="relative grid size-14 place-items-center" aria-hidden>
          <div ref={nose} className="absolute inset-0">
            {arrowOnly ? (
              <RiderDisc stale={stale}>
                <Navigation2 className="size-5 fill-current" />
              </RiderDisc>
            ) : (
              <span
                className={cn(
                  "absolute top-0 left-1/2 size-0 -translate-x-1/2 border-x-[7px] border-b-[9px] border-x-transparent",
                  stale ? "border-b-muted" : "border-b-accent",
                )}
              />
            )}
          </div>
          {!arrowOnly && (
            <RiderDisc stale={stale}>
              <Vehicle className="size-5" />
            </RiderDisc>
          )}
        </div>,
        pins.rider,
      )}
      {createPortal(<PlacePin icon={Store} name="Shop" active={target === "shop"} />, pins.shop)}
      {createPortal(<PlacePin icon={House} name="Delivery address" active={target === "home"} />, pins.home)}

      <div className="absolute right-3 bottom-9 flex flex-col gap-2">
        {!following && (
          <button type="button" className={mapButton} aria-label="Centre the map on the rider" onClick={() => setFollowing(true)}>
            <LocateFixed className="size-5" aria-hidden />
          </button>
        )}
        <div className="hidden flex-col gap-2 md:flex">
          <button
            type="button"
            className={mapButton}
            aria-label="Zoom in"
            onClick={() => {
              setFollowing(false);
              map.current?.zoomIn();
            }}
          >
            <Plus className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className={mapButton}
            aria-label="Zoom out"
            onClick={() => {
              setFollowing(false);
              map.current?.zoomOut();
            }}
          >
            <Minus className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      {route?.approximate && !stale && (
        <p className="absolute bottom-9 left-3 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] shadow-sm">
          Direction only, not the road
        </p>
      )}
      <p className="absolute right-0 bottom-0 rounded-tl-md bg-surface/85 px-2 py-1 text-[11px] leading-tight text-muted [&_a]:underline-offset-2 [&_a:hover]:underline">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>{" "}
        <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">© OpenMapTiles</a>,{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
      </p>
    </div>
  );
}

function RiderDisc({ stale, children }: { stale: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "absolute inset-2 grid place-items-center rounded-full border-[3px] border-surface shadow-md",
        stale ? "bg-muted text-background" : "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </span>
  );
}

function PlacePin({ icon: Icon, name, active }: { icon: typeof Store; name: string; active: boolean }) {
  return (
    <div className="flex flex-col items-center" title={name}>
      <span
        className={cn(
          "grid place-items-center rounded-full border-2 border-surface shadow-md",
          active ? "size-10 bg-foreground text-background" : "size-8 bg-surface text-foreground ring-1 ring-line",
        )}
      >
        <Icon className={active ? "size-5" : "size-4"} aria-hidden />
      </span>
      <span className={cn("h-2 w-0.5", active ? "bg-foreground" : "bg-muted")} aria-hidden />
    </div>
  );
}
