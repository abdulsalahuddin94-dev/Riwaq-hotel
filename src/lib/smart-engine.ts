import { type CategoryId, itemsText, postExtras, type RequestLine, slaFor } from "./guest-services";
import { toast } from "sonner";
import {
  AI_PLANNER_ID,
  GUEST_QR_ID,
  type GuestRequestType,
  guestRequestLabel,
  type MinibarItem,
  minibarCatalog,
  minibarTotal,
  minibarText,
  type Room,
  SENSOR_ID,
  taskLabel,
  templateKey,
  wingLabel,
} from "./demo-data";
import {
  activeMinutes,
  demoNow,
  displayStatus,
  finishRoom,
  type HmsState,
  isReady,
  log,
  mutate,
  roomCredits,
  staffName,
  stdMinutes,
} from "./hms-store";

/*
 * The smart-resort event engine. One place produces every live signal the dashboard shows:
 * presence sensors, minibar trays, wristband taps, guest QR requests and the assignment autopilot.
 * It runs in the browser on the demo clock and writes to the same store (and the same event log)
 * as every other action, so all screens agree. Happy path only (owner, 2026-11-29).
 */

/* ───────────────────────── Deterministic randomness ───────────────────────── */

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A stable number in [0, 1) for a key, so the same minute always produces the same events. */
export function rnd(key: string) {
  return (hash(key) % 100000) / 100000;
}

/** Each attendant's pace against the standard time (0.85 = 15% faster). */
export function speedOf(staffId: string) {
  return 0.85 + (hash(`speed-${staffId}`) % 31) / 100;
}

/* ───────────────────────── Attendant queues and predictions ───────────────────────── */

const WALK_MIN = 3;

function openCleanNow(s: HmsState, number: string) {
  return s.requests.some(
    (q) =>
      q.room === number &&
      q.type === "clean_now" &&
      (q.status === "pending" || q.status === "acknowledged"),
  );
}

function etaMinute(room: Room) {
  const m = room.arrival ? /^(\d{1,2}):(\d{2})$/.exec(room.arrival.eta.trim()) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : room.queue ? 0 : 9999;
}

/** Can the attendant start this room now? Vacant rooms yes; stayovers only when the presence sensor says the guest is out. */
export function canStart(s: HmsState, r: Room) {
  if (r.hk !== "DIRTY" || r.block || r.dnd || r.refused) return false;
  if (r.occupancy === "VACANT") return true;
  return r.presence ? !r.presence.inside : false;
}

/** The order an attendant works their rooms: guest waiting, guest asked from the room, manager rush, then by arrival time. */
export function attendantQueue(s: HmsState, staffId: string) {
  const score = (r: Room) =>
    (r.queue ? 0 : 1e6) +
    (openCleanNow(s, r.number) ? 0 : 1e5) +
    (r.rush ? 0 : 1e4) +
    Math.min(etaMinute(r), 9999) +
    (r.occupancy === "VACANT" ? 0 : 0.5);
  return s.rooms
    .filter((r) => r.attendant === staffId && canStart(s, r))
    .sort((a, b) => score(a) - score(b) || a.number.localeCompare(b.number));
}

function roomMinutes(r: Room, staffId: string) {
  return Math.round(stdMinutes(r) * speedOf(staffId));
}

/** Minutes until this attendant finishes the room in hand. */
function currentRemaining(s: HmsState, staffId: string) {
  const cur = s.rooms.find(
    (r) => r.attendant === staffId && (r.hk === "IN_PROGRESS" || r.hk === "PAUSED"),
  );
  if (!cur) return 0;
  const left = Math.max(1, roomMinutes(cur, staffId) - (activeMinutes(s, cur) ?? 0));
  return left + (cur.hk === "PAUSED" ? 5 : 0);
}

/** Work left on an attendant's list, in minutes (the autopilot balances on this). */
export function remainingMinutes(s: HmsState, staffId: string) {
  return (
    currentRemaining(s, staffId) +
    attendantQueue(s, staffId).reduce((sum, r) => sum + roomMinutes(r, staffId) + WALK_MIN, 0)
  );
}

export type Prediction = { readyAt: number; confidence: number };

/**
 * When will this room be ready? Uses the attendant's real queue and pace, so it moves as the day moves.
 * `null` = can't promise (DND or blocked). An internal estimate, never a PMS promise.
 */
export function predictReady(s: HmsState, room: Room): Prediction | null {
  const now = demoNow(s);
  if (isReady(s, room)) return { readyAt: now, confidence: 99 };
  if (room.block || room.dnd) return null;
  const st = displayStatus(room, s.settings);
  const who = room.attendant;
  if (st === "AWAITING_INSPECTION") return { readyAt: now + 1, confidence: 97 };
  if (st === "CLEANING" && who)
    return { readyAt: now + currentRemaining(s, who) + 1, confidence: 94 };
  if (st === "OCCUPIED" || room.occupancy === "OCCUPIED") {
    // A due-out: the guest leaves at noon, then the room joins the attendant's list.
    return { readyAt: Math.max(now, 12 * 60) + stdMinutes(room) + 15, confidence: 78 };
  }
  if (!who) return { readyAt: now + 20 + stdMinutes(room), confidence: 72 };
  const queue = attendantQueue(s, who);
  let t = now + currentRemaining(s, who);
  for (let i = 0; i < queue.length; i++) {
    const r = queue[i]!;
    t += WALK_MIN + roomMinutes(r, who);
    if (r.number === room.number) return { readyAt: t + 1, confidence: Math.max(74, 96 - i * 4) };
  }
  return { readyAt: t + WALK_MIN + roomMinutes(room, who) + 1, confidence: 75 };
}

/* ───────────────────────── Live lines for people ───────────────────────── */

export type LiveLine = {
  kind: "cleaning" | "paused" | "walking" | "idle" | "sos";
  room?: string | undefined;
  text: string;
  minutes?: number | undefined;
};

/** "Room 214 · cleaning 18 min", from the attendant's wristband taps. */
export function liveLine(s: HmsState, staffId: string): LiveLine {
  const sos = s.sos.find((a) => a.staffId === staffId && a.status !== "resolved");
  if (sos) return { kind: "sos", room: sos.room, text: `SOS · near Room ${sos.room}` };
  const cur = s.rooms.find(
    (r) => r.attendant === staffId && (r.hk === "IN_PROGRESS" || r.hk === "PAUSED"),
  );
  if (cur) {
    const mins = activeMinutes(s, cur) ?? 0;
    return cur.hk === "PAUSED"
      ? {
          kind: "paused",
          room: cur.number,
          text: `Room ${cur.number} · paused${cur.pauseReason ? ` · ${cur.pauseReason.toLowerCase()}` : ""}`,
          minutes: mins,
        }
      : {
          kind: "cleaning",
          room: cur.number,
          text: `Room ${cur.number} · cleaning ${mins} min`,
          minutes: mins,
        };
  }
  const tap = s.bands[staffId]?.lastTap;
  const next = attendantQueue(s, staffId)[0];
  if (next)
    return {
      kind: "walking",
      room: next.number,
      text: `Heading to Room ${next.number} · ${wingLabel(next.floor)}`,
    };
  if (tap) return { kind: "idle", room: tap.room, text: `List done · last tap Room ${tap.room}` };
  return { kind: "idle", text: "No rooms waiting" };
}

/** "Guest in room" / "Room empty for 42 min" for a room's presence sensor. */
export function presenceText(s: HmsState, room: Room) {
  if (room.occupancy !== "OCCUPIED")
    return room.hk === "IN_PROGRESS" || room.hk === "PAUSED"
      ? "Attendant inside"
      : "Empty since check-out";
  if (!room.presence) return "Guest in room";
  const mins = Math.max(0, demoNow(s) - room.presence.since);
  return room.presence.inside
    ? "Guest in room"
    : `Room empty for ${mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`}`;
}

/** The reservation (preferences, returning stays) behind a room's arrival or its current guest. */
export function guestProfile(s: HmsState, room: Room) {
  const name = room.arrival?.guest ?? room.guest;
  if (!name) return undefined;
  return s.reservations.find(
    (x) => x.guestName === name && (x.roomId === room.number || x.status === "checked_in"),
  );
}

/* ───────────────────────── The engine ───────────────────────── */

/** What guests send from the in-room QR page, in turn: item baskets from the same catalogue as the guest page. */
const QR_BASKETS: { type: GuestRequestType; category?: CategoryId; items?: RequestLine[] }[] = [
  { type: "towels", category: "housekeeping", items: [{ itemId: "towels", qty: 2 }, { itemId: "water", qty: 3 }] },
  { type: "clean_now" },
  { type: "dining", category: "dining", items: [{ itemId: "club", qty: 1 }, { itemId: "juice", qty: 1 }] },
  { type: "amenities", category: "housekeeping", items: [{ itemId: "pillow", qty: 1 }, { itemId: "slippers", qty: 2 }] },
  { type: "repair", category: "repairs", items: [{ itemId: "ac", qty: 1 }] },
  { type: "front_desk", category: "front_office", items: [{ itemId: "late_checkout", qty: 1 }] },
  { type: "dining", category: "dining", items: [{ itemId: "coffee", qty: 1 }, { itemId: "fruit", qty: 1 }] },
  { type: "clean_now" },
  { type: "amenities", category: "housekeeping", items: [{ itemId: "toiletries", qty: 2 }, { itemId: "bathrobe", qty: 1 }] },
  { type: "front_desk", category: "front_office", items: [{ itemId: "taxi", qty: 1 }] },
];
const QR_NOTES: Record<string, string> = {
  towels: "Two bath towels, from the room page",
  amenities: "Dental kit and slippers, from the room page",
  housekeeping: "Make up the room while we're at the beach",
  clean_now: "We're out for lunch, please clean now",
};
const MINIBAR_PICKS: MinibarItem[] = [
  "water",
  "water",
  "water",
  "juice",
  "soda",
  "nuts",
  "chocolate",
  "dates",
];

function nextMoveId(d: HmsState) {
  return d.autopilot.moves.reduce((m, x) => Math.max(m, x.id), 0) + 1;
}

function chance(perMinute: number, minutes: number) {
  return 1 - Math.pow(1 - perMinute, minutes);
}

function startRoom(d: HmsState, r: Room, staffId: string, now: number) {
  const band = d.bands[staffId];
  r.hk = "IN_PROGRESS";
  r.startedAt = now;
  r.completedAt = undefined;
  r.pausedMinutes = 0;
  r.pausedAt = undefined;
  r.items = {};
  if (band) band.lastTap = { room: r.number, at: now, kind: "in" };
  log(
    d,
    staffId,
    r.number,
    "BAND_TAP_IN",
    `Tapped in${band ? ` with ${band.band}` : ""} · ${taskLabel[r.taskType].toLowerCase()} started`,
  );
  for (const q of d.requests) {
    if (q.room === r.number && q.type === "clean_now" && q.status === "pending") {
      q.status = "acknowledged";
      q.acknowledgedAt = now;
    }
  }
}

function advanceRoom(d: HmsState, cur: Room, staffId: string, now: number) {
  const band = d.bands[staffId];
  if (cur.hk === "PAUSED") {
    if (cur.pausedAt !== undefined && now - cur.pausedAt >= 8) {
      cur.pausedMinutes += now - cur.pausedAt;
      cur.pausedAt = undefined;
      cur.pauseReason = undefined;
      cur.hk = "IN_PROGRESS";
      log(d, staffId, cur.number, "CLEAN_RESUMED", "Resumed cleaning");
    }
    return;
  }
  if (cur.startedAt === undefined) return;
  const need = roomMinutes(cur, staffId);
  const done = now - cur.startedAt - cur.pausedMinutes;
  const list = d.templates[templateKey(cur.taskType)];
  const ticked = Math.min(
    list.length,
    Math.floor((list.length * Math.min(done, need)) / Math.max(1, need)),
  );
  list.slice(0, ticked).forEach((it, i) => {
    if (!cur.items[it.id])
      cur.items[it.id] = {
        status: "DONE",
        by: staffId,
        at: cur.startedAt! + Math.round(((i + 1) * need) / (list.length + 1)),
        photo: it.photo || undefined,
      };
  });
  if (done < need) return;
  list.forEach((it) => {
    if (!cur.items[it.id])
      cur.items[it.id] = { status: "DONE", by: staffId, at: now, photo: it.photo || undefined };
  });
  finishRoom(d, cur.number, staffId);
  if (band) {
    band.lastTap = { room: cur.number, at: now, kind: "out" };
    band.nextAt = now + WALK_MIN;
  }
  log(d, staffId, cur.number, "BAND_TAP_OUT", `Tapped out${band ? ` with ${band.band}` : ""}`);
}

function simulateAttendants(d: HmsState, now: number) {
  for (const a of d.staff.filter((p) => p.active !== false && p.role === "ATTENDANT")) {
    const band =
      d.bands[a.id] ??
      (d.bands[a.id] = {
        band: `WB-${String(Object.keys(d.bands).length + 1).padStart(2, "0")}`,
        pairedAt: now,
      });
    const inHand = d.rooms.filter(
      (r) => r.attendant === a.id && (r.hk === "IN_PROGRESS" || r.hk === "PAUSED"),
    );
    inHand.forEach((r) => advanceRoom(d, r, a.id, now));
    if (inHand.some((r) => r.hk === "IN_PROGRESS" || r.hk === "PAUSED")) continue;
    if ((band.nextAt ?? 0) > now) continue;
    const next = attendantQueue(d, a.id)[0];
    if (next) startRoom(d, next, a.id, now);
  }
}

function simulatePresence(d: HmsState, now: number, dt: number) {
  for (const r of d.rooms) {
    if (r.occupancy !== "OCCUPIED" || r.dnd || r.block) continue;
    const p = r.presence ?? (r.presence = { inside: true, since: now });
    if (r.hk === "IN_PROGRESS" || r.hk === "PAUSED") continue;
    const roll = rnd(`presence-${r.number}-${now}`);
    if (p.inside && roll < chance(0.03, dt)) {
      r.presence = { inside: false, since: now };
      log(
        d,
        SENSOR_ID,
        r.number,
        "SENSOR_PRESENCE",
        r.hk === "DIRTY" ? "Guest left the room · free for service" : "Guest left the room",
      );
      if (rnd(`minibar-${r.number}-${now}`) < 0.4) {
        const item =
          MINIBAR_PICKS[Math.floor(rnd(`mb-item-${r.number}-${now}`) * MINIBAR_PICKS.length)] ??
          "water";
        const lines = r.minibar ?? (r.minibar = []);
        const open = lines.find((l) => l.item === item && !l.restocked);
        if (open) open.qty += 1;
        else lines.push({ item, qty: 1, at: now });
        r.minibarPosted = false;
        log(
          d,
          SENSOR_ID,
          r.number,
          "MINIBAR_TAKEN",
          `Minibar · 1 ${minibarCatalog[item].label.toLowerCase()} taken`,
        );
      }
    } else if (!p.inside && now - p.since > 25 && roll > 1 - chance(0.012, dt)) {
      r.presence = { inside: true, since: now };
      log(d, SENSOR_ID, r.number, "SENSOR_PRESENCE", "Guest back in the room");
    }
  }
}

function simulateGuestRequests(d: HmsState, prev: number, now: number) {
  // A guest scans the in-room QR about every 9 minutes.
  for (let m = Math.floor(prev / 9) + 1; m <= Math.floor(now / 9); m++) {
    const stay = d.rooms.filter(
      (r) => r.occupancy === "OCCUPIED" && !r.dnd && !r.block && r.attendant,
    );
    const r = stay[Math.floor(rnd(`qr-room-${m}`) * stay.length)];
    if (!r) continue;
    const basket = QR_BASKETS[m % QR_BASKETS.length] ?? { type: "towels" as const };
    const type = basket.type;
    const frontDesk = basket.category === "front_office";
    if (
      d.requests.some(
        (q) =>
          q.room === r.number &&
          q.type === type &&
          q.status !== "completed" &&
          q.status !== "cancelled",
      )
    )
      continue;
    const id = `GR-${105 + d.requests.length}`;
    d.requests.unshift({
      id,
      room: r.number,
      type,
      note: basket.items ? "" : (QR_NOTES[type] ?? ""),
      requestedAt: now,
      requestedBy: GUEST_QR_ID,
      status: "pending",
      // Front-desk asks go to reception; everything else to the room's attendant.
      assignedTo: frontDesk ? null : r.attendant,
      source: "guest",
      items: basket.items,
      category: basket.category,
    });
    const what = basket.items ? itemsText(basket.items) : guestRequestLabel[type];
    const to = frontDesk ? "Front desk" : staffName(d, r.attendant);
    if (type === "clean_now" && r.hk === "DIRTY") r.presence = { inside: false, since: now };
    log(
      d,
      GUEST_QR_ID,
      r.number,
      "REQUEST_SENT",
      `${what} · from the in-room QR page · sent to ${to}`,
    );
    toast(`Room ${r.number} · ${what}`, {
      description: `From the in-room QR page · sent to ${to}`,
      duration: 4000,
    });
  }
  // Attendants pick requests up on the phone; happy path: on it in 3 min, done in about 10.
  // About one in four is slow to be picked up, so the manager sees a late request now and then.
  for (const q of d.requests) {
    if (q.type === "clean_now") continue;
    const pickUp = rnd(`slow-${q.id}`) < 0.25 ? slaFor(q) + 4 : 3;
    if (q.status === "pending" && now - q.requestedAt >= pickUp) {
      q.status = "acknowledged";
      q.acknowledgedAt = now;
      log(
        d,
        q.assignedTo,
        q.room,
        "REQUEST_ACKNOWLEDGED",
        `${guestRequestLabel[q.type]} · on the way`,
      );
    } else if (
      q.status === "acknowledged" &&
      q.acknowledgedAt !== undefined &&
      now - q.acknowledgedAt >= (q.category === "dining" ? 18 : 9)
    ) {
      q.status = "completed";
      q.completedAt = now;
      log(d, q.assignedTo, q.room, "REQUEST_COMPLETED", `${q.items ? itemsText(q.items) : guestRequestLabel[q.type]} · delivered`);
      const room = d.rooms.find((x) => x.number === q.room);
      const posted = room ? postExtras(room, q, d.requests, now) : 0;
      if (posted) log(d, null, q.room, "EXTRAS_POSTED", `QAR ${posted} posted to the guest's bill · ${itemsText(q.items)}`);
    }
  }
}

/** Autopilot: put every unassigned room on the lightest list nearby. */
function autopilotAssign(d: HmsState, now: number) {
  const attendants = d.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const pending = d.rooms.filter(
    (r) => !r.attendant && !r.block && r.hk !== "INSPECTED" && !(r.hk === "CLEAN"),
  );
  let count = 0;
  for (const r of pending.sort(
    (a, b) =>
      Number(!!b.queue) - Number(!!a.queue) ||
      Number(!!b.vip) - Number(!!a.vip) ||
      a.number.localeCompare(b.number),
  )) {
    const ranked = attendants
      .map((a) => ({
        a,
        cost:
          remainingMinutes(d, a.id) -
          (d.rooms.some((x) => x.attendant === a.id && x.floor === r.floor) ? 25 : 0),
      }))
      .sort((x, y) => x.cost - y.cost);
    const target = ranked[0]?.a;
    if (!target) continue;
    r.attendant = target.id;
    const reason = r.queue
      ? "Guest waiting in the lobby"
      : r.taskType === "DEPARTURE"
        ? "New check-out"
        : "Unassigned room";
    d.autopilot.moves.unshift({
      id: nextMoveId(d),
      at: now,
      room: r.number,
      from: null,
      to: target.id,
      reason,
    });
    log(
      d,
      AI_PLANNER_ID,
      r.number,
      "ROOM_ASSIGNED",
      `Autopilot assigned to ${target.name} · ${reason.toLowerCase()}`,
    );
    count++;
  }
  return count;
}

/** Minutes of extra work over the team average that count as "behind". */
export const BEHIND_MIN = 20;

/** Each attendant's work left and how far behind (+) or ahead (-) of the team average they are, in minutes. */
export function teamPace(s: HmsState) {
  const attendants = s.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const load = attendants.map((a) => ({ a, rem: remainingMinutes(s, a.id) }));
  const avg = load.length ? load.reduce((sum, x) => sum + x.rem, 0) / load.length : 0;
  return new Map(load.map((x) => [x.a.id, { rem: x.rem, behindBy: Math.round(x.rem - avg) }]));
}

/** Rooms autopilot already moved between people this shift. They stay put for the rest of it. */
function rebalancedRooms(d: HmsState) {
  return new Set(d.autopilot.moves.filter((m) => m.from && !m.undone).map((m) => m.room));
}

/**
 * Autopilot: move one room from the person furthest behind to someone with slack.
 * Rules that stop rooms bouncing between people:
 * - a room autopilot already moved this shift never moves again;
 * - the receiver must not be behind, and must not become behind with the room;
 * - after the move the receiver still has less work left than the giver.
 */
export function autopilotRebalance(d: HmsState, now: number, minGap = 40) {
  const attendants = d.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const load = attendants
    .map((a) => ({ a, rem: remainingMinutes(d, a.id) }))
    .sort((x, y) => y.rem - x.rem);
  d.autopilot.lastRebalance = now;
  const avg = load.length ? load.reduce((sum, x) => sum + x.rem, 0) / load.length : 0;
  const heavy = load[0];
  if (!heavy || heavy.rem - avg < BEHIND_MIN) return null;
  const locked = rebalancedRooms(d);
  const candidates = attendantQueue(d, heavy.a.id)
    .filter((r) => !r.queue && !r.pinned && !r.rush && !locked.has(r.number))
    .reverse();
  if (!candidates.length) return null;
  // Lightest first; nobody who is already behind.
  const receivers = load
    .slice(1)
    .reverse()
    .filter((x) => x.rem - avg < BEHIND_MIN && heavy.rem - x.rem >= minGap);
  let pick: { r: Room; to: (typeof load)[number] } | null = null;
  for (const to of receivers) {
    const wings = new Set(d.rooms.filter((r) => r.attendant === to.a.id).map((r) => r.floor));
    const fits = candidates.filter((r) => {
      const give = roomMinutes(r, heavy.a.id) + WALK_MIN;
      const take = roomMinutes(r, to.a.id) + WALK_MIN;
      return to.rem + take - avg < BEHIND_MIN && to.rem + take < heavy.rem - give;
    });
    const r = fits.find((x) => wings.has(x.floor)) ?? fits[0];
    if (r) {
      pick = { r, to };
      break;
    }
  }
  if (!pick) return null;
  const { r, to: light } = pick;
  const reason = `${heavy.a.name.split(" ")[0]} is ${Math.round(heavy.rem - avg)} min behind`;
  r.attendant = light.a.id;
  d.autopilot.moves.unshift({
    id: nextMoveId(d),
    at: now,
    room: r.number,
    from: heavy.a.id,
    to: light.a.id,
    reason,
  });
  log(
    d,
    AI_PLANNER_ID,
    r.number,
    "ROOM_REASSIGNED",
    `Autopilot moved from ${heavy.a.name} to ${light.a.name} · ${reason}`,
  );
  return { room: r.number, from: heavy.a.name, to: light.a.name, reason };
}

/** One engine step on the demo clock. Safe to call often: it only acts when a demo minute has passed. */
export function engineTick() {
  mutate((d) => {
    const now = demoNow(d);
    const prev = d.engineMinute ?? now;
    if (now <= prev) return;
    const dt = Math.min(30, now - prev);
    d.engineMinute = now;
    simulatePresence(d, now, dt);
    simulateGuestRequests(d, prev, now);
    if (d.autopilot.on) {
      autopilotAssign(d, now);
      if (now - d.autopilot.lastRebalance >= 15) autopilotRebalance(d, now);
    }
    simulateAttendants(d, now);
  });
}

/* ───────────────────────── Actions ───────────────────────── */

let sosSeq = 0;

export const smart = {
  setAutopilot(on: boolean, actor: string) {
    mutate((d) => {
      d.autopilot.on = on;
      log(
        d,
        actor,
        undefined,
        "AUTOPILOT",
        on
          ? "Autopilot turned on · it assigns and rebalances rooms through the day"
          : "Autopilot paused · assignments stay as they are",
      );
    });
  },

  /** Run autopilot now: assign what's open and rebalance if anyone is behind. */
  runAutopilot(actor: string) {
    const result = { assigned: 0, moved: null as ReturnType<typeof autopilotRebalance> };
    mutate((d) => {
      const now = demoNow(d);
      result.assigned = autopilotAssign(d, now);
      result.moved = autopilotRebalance(d, now, 20);
      log(
        d,
        actor,
        undefined,
        "AUTOPILOT",
        `Autopilot run on request · ${result.assigned} assigned${result.moved ? ` · moved ${result.moved.room}` : ""}`,
      );
    });
    return result;
  },

  undoMove(id: number, actor: string) {
    mutate((d) => {
      const move = d.autopilot.moves.find((m) => m.id === id);
      if (!move || move.undone) return;
      const r = d.rooms.find((x) => x.number === move.room);
      if (!r) return;
      move.undone = true;
      if (r.hk === "DIRTY") {
        r.attendant = move.from;
        r.pinned = true;
      }
      log(
        d,
        actor,
        r.number,
        "AUTOPILOT_UNDO",
        `Autopilot move undone · back to ${move.from ? staffName(d, move.from) : "unassigned"} · autopilot won't move it again`,
      );
    });
  },

  /** "Fix" on an at-risk arrival: the room goes next on the list of whoever can reach it first. */
  rushRoom(number: string, actor: string) {
    let to = "";
    mutate((d) => {
      const r = d.rooms.find((x) => x.number === number);
      if (!r) return;
      r.rush = true;
      if (r.hk === "DIRTY") {
        const attendants = d.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
        const best = attendants
          .map((a) => ({ a, t: currentRemaining(d, a.id) + (a.id === r.attendant ? 0 : 2) }))
          .sort((x, y) => x.t - y.t)[0];
        if (best && best.a.id !== r.attendant) r.attendant = best.a.id;
        r.pinned = true;
      }
      to = staffName(d, r.attendant);
      log(d, actor, number, "ROOM_RUSHED", `Rushed for the arrival · next on ${to}'s list`);
    });
    return to;
  },

  postMinibar(number: string, actor: string) {
    mutate((d) => {
      const r = d.rooms.find((x) => x.number === number);
      if (!r?.minibar?.length || r.minibarPosted) return;
      r.minibarPosted = true;
      log(
        d,
        actor,
        number,
        "MINIBAR_POSTED",
        `Minibar QAR ${minibarTotal(r.minibar)} posted to the guest's bill · ${minibarText(r.minibar)}`,
      );
    });
  },

  /** The wristband button: a silent alert with the wearer's last tap as location. */
  triggerSos(staffId?: string) {
    let id = "";
    mutate((d) => {
      const busy = d.staff.filter(
        (p) =>
          p.active !== false &&
          p.role === "ATTENDANT" &&
          !d.sos.some((a) => a.staffId === p.id && a.status !== "resolved"),
      );
      const pickOne =
        busy.find((p) => p.id === staffId) ??
        busy.find((p) =>
          d.rooms.some(
            (r) =>
              r.attendant === p.id &&
              r.floor === 4 &&
              (r.hk === "IN_PROGRESS" || r.hk === "PAUSED"),
          ),
        ) ??
        busy.find((p) =>
          d.rooms.some(
            (r) => r.attendant === p.id && (r.hk === "IN_PROGRESS" || r.hk === "PAUSED"),
          ),
        ) ??
        busy[0];
      if (!pickOne) return;
      const room =
        d.rooms.find(
          (r) => r.attendant === pickOne.id && (r.hk === "IN_PROGRESS" || r.hk === "PAUSED"),
        )?.number ??
        d.bands[pickOne.id]?.lastTap?.room ??
        d.rooms.find((r) => r.attendant === pickOne.id)?.number ??
        "";
      sosSeq += 1;
      id = `SOS-${demoNow(d)}-${sosSeq}`;
      d.sos.unshift({ id, staffId: pickOne.id, room, at: demoNow(d), status: "active" });
      log(
        d,
        pickOne.id,
        room || undefined,
        "SOS",
        `SOS from wristband ${d.bands[pickOne.id]?.band ?? ""} · ${room ? `near Room ${room}, ${wingLabel(Number(room[0]))}` : "location unknown"}`,
      );
    });
    return id;
  },

  sosCall(id: string, actor: string) {
    mutate((d) => {
      const a = d.sos.find((x) => x.id === id);
      if (!a) return;
      a.calledAt = demoNow(d);
      log(d, actor, a.room || undefined, "SOS_CALL", `Called ${staffName(d, a.staffId)}`);
    });
  },

  sosSecurity(id: string, actor: string) {
    mutate((d) => {
      const a = d.sos.find((x) => x.id === id);
      if (!a) return;
      a.status = "security";
      a.securityAt = demoNow(d);
      log(
        d,
        actor,
        a.room || undefined,
        "SOS_SECURITY",
        `Security sent to Room ${a.room} · ${staffName(d, a.staffId)}`,
      );
    });
  },

  sosResolve(id: string, actor: string) {
    mutate((d) => {
      const a = d.sos.find((x) => x.id === id);
      if (!a) return;
      a.status = "resolved";
      a.resolvedAt = demoNow(d);
      a.resolvedBy = actor;
      log(
        d,
        actor,
        a.room || undefined,
        "SOS_RESOLVED",
        `SOS resolved · ${staffName(d, a.staffId)} is safe`,
      );
    });
  },
};
