/** Presentation-only staff tracking. Never writes to operational state. */
export function trackingPolicy(active: boolean) {
  return { cameraLocked: active, canOrbit: !active, canZoom: !active, canPickRoom: !active };
}

export function trackingPoint(
  from: readonly [number, number],
  to: readonly [number, number],
  elapsedSeconds: number,
  walking: boolean,
  reducedMotion = false,
) {
  const progress = walking && !reducedMotion ? Math.min(1, Math.max(0, elapsedSeconds / 45)) : 1;
  return {
    x: from[0] + (to[0] - from[0]) * progress,
    z: from[1] + (to[1] - from[1]) * progress,
    heading: Math.atan2(to[0] - from[0], -(to[1] - from[1])) * 180 / Math.PI,
  };
}