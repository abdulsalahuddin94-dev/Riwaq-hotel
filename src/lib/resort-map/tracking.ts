/** Presentation-only staff tracking. Never writes to operational state. */
export function trackingPolicy(active: boolean) {
  return { cameraLocked: active, canOrbit: !active, canZoom: !active, canPickRoom: !active };
}

export type Frame2 = { minX: number; maxX: number; minZ: number; maxZ: number };

/** The ground rectangle the housekeeper view frames: where the rooms actually are, plus a margin, instead of the
 *  whole resort rectangle. Closer in, and every wristband position still lands inside the frame. */
export function trackingFrame(rooms: Record<string, readonly [number, number]>, margin = 8): Frame2 {
  const pts = Object.values(rooms);
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  return {
    minX: Math.min(...xs) - margin,
    maxX: Math.max(...xs) + margin,
    minZ: Math.min(...zs) - margin,
    maxZ: Math.max(...zs) + margin,
  };
}

/** metres per second: a slow stroll, so arrows read as live people instead of snapping between rooms */
export const WALK_SPEED = 1.4;
const WALK_MIN_SECONDS = 12;
const WALK_MAX_SECONDS = 150;
/** a stationary attendant still turns slowly around their room, so no arrow ever freezes */
const IDLE_RADIUS = 2.6;
const IDLE_SECONDS = 48;

/** how long the slow stroll from `from` to `to` takes: long hops get proportionally more time */
export function walkSeconds(from: readonly [number, number], to: readonly [number, number]) {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return Math.min(WALK_MAX_SECONDS, Math.max(WALK_MIN_SECONDS, d / WALK_SPEED));
}

/** a stable per-person bearing, so two attendants standing still never face the same way */
function seedAngle(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 3600) / 10;
}

export function trackingPoint(
  from: readonly [number, number],
  to: readonly [number, number],
  elapsedSeconds: number,
  walking: boolean,
  reducedMotion = false,
  seed = "",
) {
  const progress = walking && !reducedMotion ? Math.min(1, Math.max(0, elapsedSeconds / walkSeconds(from, to))) : 1;
  const x = from[0] + (to[0] - from[0]) * progress;
  const z = from[1] + (to[1] - from[1]) * progress;
  if (!walking && !reducedMotion && seed) {
    const a = ((seedAngle(seed) + (elapsedSeconds / IDLE_SECONDS) * 360) % 360) * Math.PI / 180;
    return {
      x: x + Math.cos(a) * IDLE_RADIUS,
      z: z + Math.sin(a) * IDLE_RADIUS,
      heading: (a * 180) / Math.PI + 180,
    };
  }
  return {
    x,
    z,
    heading: Math.atan2(to[0] - from[0], -(to[1] - from[1])) * 180 / Math.PI,
  };
}
