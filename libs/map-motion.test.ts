import { describe, expect, it } from "vitest";
import type { LngLat } from "@/types/tracking";
import { alongPath, bearing, boundsOf, distanceMetres, isLngLat, pathBetween, pathLength, shortestTurn } from "./map-motion";

const A: LngLat = [-0.18, 5.55];
const B: LngLat = [-0.18, 5.56];
const C: LngLat = [-0.17, 5.56];

describe("isLngLat", () => {
  it("accepts a real position and refuses anything half known", () => {
    expect(isLngLat(A)).toBe(true);
    expect(isLngLat([-0.18, null])).toBe(false);
    expect(isLngLat([undefined, 5.5])).toBe(false);
    expect(isLngLat([5.5, 181])).toBe(false);
    expect(isLngLat(null)).toBe(false);
  });
});

describe("turning", () => {
  it("reads directions as a compass does", () => {
    expect(bearing(A, B)).toBeCloseTo(0);
    expect(bearing(B, C)).toBeCloseTo(90);
    expect(bearing(B, A)).toBeCloseTo(180);
    expect(bearing(C, B)).toBeCloseTo(270);
  });

  it("goes the short way round north", () => {
    expect(shortestTurn(350, 10)).toBe(370);
    expect(shortestTurn(10, 350)).toBe(-10);
    expect(shortestTurn(725, 0)).toBe(720);
  });
});

describe("pathBetween", () => {
  const road = [A, B, C];

  it("follows the road round a corner", () => {
    const from: LngLat = [-0.18, 5.558];
    const to: LngLat = [-0.177, 5.56];
    expect(pathBetween(road, from, to)).toEqual([from, B, to]);
  });

  it("goes straight when there is no road, or either end is off it", () => {
    const off: LngLat = [-0.16, 5.54];
    expect(pathBetween(null, A, C)).toEqual([A, C]);
    expect(pathBetween(road, off, C)).toEqual([off, C]);
    expect(pathBetween(road, A, off)).toEqual([A, off]);
  });

  it("goes straight back when the rider turns round", () => {
    const from: LngLat = [-0.177, 5.56];
    const to: LngLat = [-0.18, 5.558];
    expect(pathBetween(road, from, to)).toEqual([from, to]);
  });
});

describe("alongPath", () => {
  const path = [A, B, C];

  it("starts at the beginning and ends at the end", () => {
    expect(alongPath(path, 0)).toMatchObject({ point: A, rest: path });
    expect(alongPath(path, 1)).toEqual({ point: C, heading: null, rest: [C] });
    expect(alongPath(path, 4).point).toEqual(C);
  });

  it("moves at an even speed and faces along the road", () => {
    const early = alongPath(path, 0.25);
    expect(early.heading).toBeCloseTo(0);
    expect(distanceMetres(A, early.point)).toBeCloseTo(pathLength(path) / 4, 0);
    const late = alongPath(path, 0.75);
    expect(late.heading).toBeCloseTo(90);
    expect(late.rest).toEqual([late.point, C]);
  });

  it("copes with a path of one point", () => {
    expect(alongPath([A], 0.5)).toEqual({ point: A, heading: null, rest: [A] });
  });
});

describe("boundsOf", () => {
  it("wraps every point", () => {
    expect(boundsOf([C, A])).toEqual([[-0.18, 5.55], [-0.17, 5.56]]);
    expect(boundsOf([])).toBeNull();
  });
});
