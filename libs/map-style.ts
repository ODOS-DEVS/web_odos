/**
 * The ODOS street map: OpenFreeMap's vector tiles (OpenMapTiles layers) drawn in the site's own
 * colours, light and dark. No key and no usage limit; the credit must stay on the map.
 */

import type { FilterSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { Theme } from "@/hooks/use-theme";

type Palette = {
  land: string;
  built: string;
  green: string;
  water: string;
  building: string;
  path: string;
  minor: string;
  major: string;
  casing: string;
  rail: string;
  place: string;
  street: string;
  waterLabel: string;
  halo: string;
  route: string;
  routeEdge: string;
};

const PALETTES: Record<Theme, Palette> = {
  light: {
    land: "#f3f1ea",
    built: "#efece3",
    green: "#dde7d2",
    water: "#bcd6df",
    building: "#e7e2d6",
    path: "#e2dccd",
    minor: "#ffffff",
    major: "#ffffff",
    casing: "#dcd6c7",
    rail: "#d3ccbc",
    place: "#38342b",
    street: "#6b675e",
    waterLabel: "#4d7685",
    halo: "#fbfaf7",
    route: "#c23d0e",
    routeEdge: "#ffffff",
  },
  dark: {
    land: "#191814",
    built: "#1c1b17",
    green: "#1e251c",
    water: "#14262d",
    building: "#24221d",
    path: "#2b2923",
    minor: "#312e27",
    major: "#423e35",
    casing: "#12110e",
    rail: "#33302a",
    place: "#d9d4c7",
    street: "#a19c90",
    waterLabel: "#6f97a5",
    halo: "#12110e",
    route: "#ff7a45",
    routeEdge: "#12110e",
  },
};

export const ROUTE_SOURCE = "odos-route";

const MAJOR = ["primary", "secondary", "tertiary", "trunk"];
const MINOR = ["minor", "service", "track"];

const classIn = (classes: string[]): FilterSpecification => ["match", ["get", "class"], classes, true, false];

/** Line width in pixels at a few zooms, growing smoothly between them. */
const width = (...stops: [zoom: number, px: number][]) =>
  ["interpolate", ["exponential", 1.4], ["zoom"], ...stops.flat()] as unknown as number;

const name = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]] as unknown as string;

export function odosMapStyle(theme: Theme): StyleSpecification {
  const c = PALETTES[theme];
  const label = (size: number | [number, number, number, number]) => ({
    "text-field": name,
    "text-font": ["Noto Sans Regular"],
    "text-size": (Array.isArray(size) ? ["interpolate", ["linear"], ["zoom"], ...size] : size) as unknown as number,
  });
  const ink = (colour: string) => ({ "text-color": colour, "text-halo-color": c.halo, "text-halo-width": 1.4 });
  const roads = { source: "map", "source-layer": "transportation", type: "line" } as const;
  const round = { "line-cap": "round", "line-join": "round" } as const;

  const layers: LayerSpecification[] = [
    { id: "land", type: "background", paint: { "background-color": c.land } },
    {
      id: "built",
      type: "fill",
      source: "map",
      "source-layer": "landuse",
      filter: classIn(["residential", "commercial", "retail", "industrial"]),
      paint: { "fill-color": c.built },
    },
    {
      id: "green",
      type: "fill",
      source: "map",
      "source-layer": "landcover",
      filter: classIn(["wood", "grass"]),
      paint: { "fill-color": c.green, "fill-opacity": 0.7 },
    },
    { id: "park", type: "fill", source: "map", "source-layer": "park", paint: { "fill-color": c.green } },
    { id: "water", type: "fill", source: "map", "source-layer": "water", paint: { "fill-color": c.water } },
    {
      id: "waterway",
      type: "line",
      source: "map",
      "source-layer": "waterway",
      paint: { "line-color": c.water, "line-width": width([10, 0.6], [16, 4]) },
    },
    {
      id: "building",
      type: "fill",
      source: "map",
      "source-layer": "building",
      minzoom: 14,
      paint: { "fill-color": c.building, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.5, 1] },
    },
    {
      id: "rail",
      ...roads,
      filter: classIn(["rail", "transit"]),
      paint: { "line-color": c.rail, "line-width": width([11, 0.6], [17, 2.4]) },
    },
    {
      id: "path",
      ...roads,
      minzoom: 15,
      filter: classIn(["path"]),
      paint: { "line-color": c.path, "line-width": width([15, 0.8], [18, 2.5]), "line-dasharray": [2, 1.5] },
    },
    {
      id: "minor-edge",
      ...roads,
      minzoom: 13,
      filter: classIn(MINOR),
      layout: round,
      paint: { "line-color": c.casing, "line-width": width([13, 1.4], [16, 7.5], [19, 24]) },
    },
    {
      id: "major-edge",
      ...roads,
      filter: classIn([...MAJOR, "motorway"]),
      layout: round,
      paint: { "line-color": c.casing, "line-width": width([8, 1.4], [13, 5], [16, 13], [19, 34]) },
    },
    {
      id: "minor",
      ...roads,
      minzoom: 12,
      filter: classIn(MINOR),
      layout: round,
      paint: { "line-color": c.minor, "line-width": width([12, 0.5], [16, 5.5], [19, 21]) },
    },
    {
      id: "major",
      ...roads,
      filter: classIn([...MAJOR, "motorway"]),
      layout: round,
      paint: { "line-color": c.major, "line-width": width([8, 0.7], [13, 3.4], [16, 10.5], [19, 30]) },
    },
    {
      id: "route-edge",
      type: "line",
      source: ROUTE_SOURCE,
      filter: ["!", ["get", "approximate"]],
      layout: round,
      paint: { "line-color": c.routeEdge, "line-width": width([10, 6], [16, 11]) },
    },
    {
      id: "route",
      type: "line",
      source: ROUTE_SOURCE,
      filter: ["!", ["get", "approximate"]],
      layout: round,
      paint: { "line-color": c.route, "line-width": width([10, 3.5], [16, 6.5]) },
    },
    {
      id: "route-direction",
      type: "line",
      source: ROUTE_SOURCE,
      filter: ["get", "approximate"],
      layout: round,
      paint: { "line-color": c.route, "line-width": 3, "line-dasharray": [0.2, 2.4] },
    },
    {
      id: "street-minor",
      type: "symbol",
      source: "map",
      "source-layer": "transportation_name",
      minzoom: 15,
      filter: classIn(MINOR),
      layout: { ...label(11), "symbol-placement": "line" },
      paint: ink(c.street),
    },
    {
      id: "street-major",
      type: "symbol",
      source: "map",
      "source-layer": "transportation_name",
      minzoom: 12.5,
      filter: classIn([...MAJOR, "motorway"]),
      layout: { ...label([13, 11, 17, 13]), "symbol-placement": "line" },
      paint: ink(c.street),
    },
    {
      id: "landmark",
      type: "symbol",
      source: "map",
      "source-layer": "poi",
      minzoom: 15,
      filter: ["<=", ["get", "rank"], 12],
      layout: { ...label(11), "text-max-width": 8, "text-padding": 12 },
      paint: ink(c.street),
    },
    {
      id: "water-name",
      type: "symbol",
      source: "map",
      "source-layer": "water_name",
      layout: { ...label(12), "text-font": ["Noto Sans Italic"] },
      paint: ink(c.waterLabel),
    },
    {
      id: "area",
      type: "symbol",
      source: "map",
      "source-layer": "place",
      minzoom: 11,
      filter: classIn(["suburb", "neighbourhood", "quarter", "village", "hamlet"]),
      layout: { ...label([11, 11, 16, 15]), "text-max-width": 8 },
      paint: ink(c.place),
    },
    {
      id: "town",
      type: "symbol",
      source: "map",
      "source-layer": "place",
      maxzoom: 14,
      filter: classIn(["city", "town"]),
      layout: { ...label([6, 12, 13, 17]), "text-font": ["Noto Sans Bold"] },
      paint: ink(c.place),
    },
  ];

  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      map: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      [ROUTE_SOURCE]: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    },
    layers,
  };
}
