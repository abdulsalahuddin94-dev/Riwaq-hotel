import { describe, expect, test } from "bun:test";
import { trackingPoint, trackingPolicy, trackingFrame, walkSeconds, WALK_SPEED } from "./tracking";
import { mapLayout } from "./layout";

describe("housekeeper tracking view", () => {
  test("tracking locks orbit, zoom and room navigation", () => {
    expect(trackingPolicy(true)).toEqual({ cameraLocked: true, canOrbit: false, canZoom: false, canPickRoom: false });
    expect(trackingPolicy(false)).toEqual({ cameraLocked: false, canOrbit: true, canZoom: true, canPickRoom: true });
  });
  test("a walk keeps one slow pace and never overshoots the room", () => {
    const from = [0, 0], to = [90, 45];
    const seconds = walkSeconds(from, to);
    expect(seconds).toBeCloseTo(Math.hypot(90, 45) / WALK_SPEED, 1);
    expect(trackingPoint(from, to, seconds / 2, true)).toMatchObject({ x: 45, z: 22.5 });
    expect(trackingPoint(from, to, seconds * 3, true)).toMatchObject({ x: 90, z: 45 });
  });
  test("a long hop takes longer than a short one, and no stroll is faster than the slow pace", () => {
    expect(walkSeconds([0, 0], [90, 45])).toBeGreaterThan(walkSeconds([0, 0], [10, 0]));
    expect(walkSeconds([0, 0], [4, 0])).toBeGreaterThanOrEqual(12);
  });
  test("non-walking staff and reduced-motion arrows remain stationary", () => {
    expect(trackingPoint([0, 0], [90, 45], 5, false)).toMatchObject({ x: 90, z: 45 });
    expect(trackingPoint([0, 0], [90, 45], 5, true, true)).toMatchObject({ x: 90, z: 45 });
    expect(trackingPoint([0, 0], [90, 45], 5, false, true, "s1")).toMatchObject({ x: 90, z: 45 });
  });
  test("a stationary attendant turns slowly around the room and keeps facing a different way each time", () => {
    const now = trackingPoint([0, 0], [90, 45], 0, false, false, "s1");
    const later = trackingPoint([0, 0], [90, 45], 12, false, false, "s1");
    expect(Math.hypot(now.x - 90, now.z - 45)).toBeLessThanOrEqual(2.6 + 0.001);
    expect(Math.hypot(later.x - now.x, later.z - now.z)).toBeGreaterThan(0.5);
    expect(Math.hypot(later.x - 90, later.z - 45)).toBeLessThanOrEqual(2.6 + 0.001);
  });
  test("arrows do not all point in the same direction", () => {
    const ids = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"];
    const headings = ids.map((id) => trackingPoint([0, 0], [90, 45], 0, false, false, id).heading);
    expect(new Set(headings.map((h) => Math.round(h))).size).toBeGreaterThanOrEqual(6);
  });
  test("the housekeeper frame sits closer than the overview and still holds every room", () => {
    const frame = trackingFrame(mapLayout.rooms);
    const home = mapLayout.home;
    expect(frame.maxX - frame.minX).toBeLessThan(home.maxX - home.minX);
    expect(frame.maxZ - frame.minZ).toBeLessThan(home.maxZ - home.minZ);
    for (const [x, z] of Object.values(mapLayout.rooms)) {
      expect(x >= frame.minX && x <= frame.maxX && z >= frame.minZ && z <= frame.maxZ).toBe(true);
    }
  });
});
