import type { Room } from "@/lib/demo-data";
import { demoNow, type HmsState } from "@/lib/hms-store";
import { predictReady } from "@/lib/smart-engine";

/**
 * Estimated minutes until a room is READY, from the attendant's live queue and pace (`predictReady`).
 * `null` means it can't be estimated (DND or blocked): treat as a risk.
 * This is an internal estimate, never a PMS promise.
 */
export function minutesToReady(s: HmsState, room: Room): number | null {
  const p = predictReady(s, room);
  return p ? Math.max(0, p.readyAt - demoNow(s)) : null;
}

/** Arrival time in minutes after midnight. Guests already waiting count as "now". */
export function arrivalMinute(s: HmsState, room: Room): number | null {
  if (!room.arrival) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(room.arrival.eta.trim());
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return demoNow(s);
}

export type ArrivalRisk = "ready" | "ontrack" | "tight" | "late";

export function arrivalRisk(
  s: HmsState,
  room: Room,
): { risk: ArrivalRisk; readyAt: number | null; eta: number; confidence: number } | null {
  const eta = arrivalMinute(s, room);
  if (eta === null) return null;
  const p = predictReady(s, room);
  if (!p) return { risk: "late", readyAt: null, eta, confidence: 0 };
  if (p.readyAt <= demoNow(s)) return { risk: "ready", readyAt: demoNow(s), eta, confidence: p.confidence };
  const slack = eta - p.readyAt;
  return { risk: slack < 0 ? "late" : slack < 30 ? "tight" : "ontrack", readyAt: p.readyAt, eta, confidence: p.confidence };
}

export const riskLabel: Record<ArrivalRisk, string> = {
  ready: "Ready",
  ontrack: "On track",
  tight: "Tight",
  late: "At risk",
};
