import { describe, expect, test } from "bun:test";
import { trackingPoint, trackingPolicy } from "./tracking";

describe("housekeeper tracking view", () => {
  test("tracking locks orbit, zoom and room navigation", () => {
    expect(trackingPolicy(true)).toEqual({ cameraLocked: true, canOrbit: false, canZoom: false, canPickRoom: false });
    expect(trackingPolicy(false)).toEqual({ cameraLocked: false, canOrbit: true, canZoom: true, canPickRoom: true });
  });
  test("walking arrows move toward their destination without overshooting", () => {
    expect(trackingPoint([0, 0], [90, 45], 22.5, true)).toMatchObject({ x: 45, z: 22.5 });
    expect(trackingPoint([0, 0], [90, 45], 100, true)).toMatchObject({ x: 90, z: 45 });
  });
  test("non-walking staff and reduced-motion arrows remain stationary", () => {
    expect(trackingPoint([0, 0], [90, 45], 5, false)).toMatchObject({ x: 90, z: 45 });
    expect(trackingPoint([0, 0], [90, 45], 5, true, true)).toMatchObject({ x: 90, z: 45 });
  });
});