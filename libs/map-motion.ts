/** The geometry behind a moving rider on the map. Points are [longitude, latitude]. */

import { distanceKm } from "./geo";
import type { LngLat } from "@/types/tracking";

export function isLngLat(value: unknown): value is LngLat {
  if (!Array.isArray(value) || value.length < 2) return false;
  const [lng, lat] = value;
  return Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90;
}

export function distanceMetres(a: LngLat, b: LngLat): number {
  return distanceKm({ longitude: a[0], latitude: a[1] }, { longitude: b[0], latitude: b[1] }) * 1000;
}

const rad = Math.PI / 180;

/** Compass direction from one point to another, 0 to 360, north up. */
export function bearing(from: LngLat, to: LngLat): number {
  const east = (to[0] - from[0]) * Math.cos(((from[1] + to[1]) / 2) * rad);
  const north = to[1] - from[1];
  return (Math.atan2(east, north) / rad + 360) % 360;
}

/** `to` rewritten so that turning there from `from` goes the short way round. */
export function shortestTurn(from: number, to: number): number {
  return from + ((((to - from) % 360) + 540) % 360) - 180;
}

type Projection = { index: number; point: LngLat; distance: number };

/** The closest place on a line. `index` is the segment it falls on. */
function project(line: readonly LngLat[], point: LngLat): Projection | null {
  const squeeze = Math.cos(point[1] * rad);
  let best: Projection | null = null;
  for (let index = 0; index < line.length - 1; index++) {
    const [ax, ay] = line[index];
    const [bx, by] = line[index + 1];
    const dx = (bx - ax) * squeeze;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - ax) * squeeze * dx + (point[1] - ay) * dy) / length));
    const at: LngLat = [ax + (bx - ax) * t, ay + (by - ay) * t];
    const distance = distanceMetres(point, at);
    if (!best || distance < best.distance) best = { index, point: at, distance };
  }
  return best;
}

const ON_ROUTE_METRES = 45;

/**
 * The way to draw a rider moving from one reported position to the next: along the road they were
 * already following when both positions are on it, otherwise straight across.
 */
export function pathBetween(route: readonly LngLat[] | null, from: LngLat, to: LngLat): LngLat[] {
  const straight = [from, to];
  if (!route || route.length < 2) return straight;
  const start = project(route, from);
  const end = project(route, to);
  if (!start || !end || start.distance > ON_ROUTE_METRES || end.distance > ON_ROUTE_METRES) return straight;
  if (end.index <= start.index) return straight;
  return [from, ...route.slice(start.index + 1, end.index + 1), to];
}

export function pathLength(path: readonly LngLat[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += distanceMetres(path[i - 1], path[i]);
  return total;
}

/** Where someone is after covering `share` (0 to 1) of a path, which way they face, and what's left. */
export function alongPath(path: readonly LngLat[], share: number): { point: LngLat; heading: number | null; rest: LngLat[] } {
  const last = path[path.length - 1];
  let left = pathLength(path) * Math.max(0, Math.min(1, share));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const step = distanceMetres(a, b);
    if (step > 0 && left < step) {
      const t = left / step;
      const point: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return { point, heading: bearing(a, b), rest: [point, ...path.slice(i)] };
    }
    left -= step;
  }
  return { point: last, heading: null, rest: [last] };
}

/** The south-west and north-east corners around some points. */
export function boundsOf(points: readonly LngLat[]): [LngLat, LngLat] | null {
  if (points.length === 0) return null;
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}
