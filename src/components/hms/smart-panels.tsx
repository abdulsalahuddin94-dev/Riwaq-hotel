import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUp,
  AutoMode,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  DoorOpen,
  Favorite,
  LocalBar,
  Pause,
  PersonIn,
  Phone,
  Play,
  Police,
  QrCode,
  Receipt,
  Sensors,
  Sos,
  Sparkles,
  Sunny,
  Timer,
  Undo,
  Watch,
  X,
} from "./msym";
import { EmptyState } from "./demo-states";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { TextField } from "./fields";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  AI_PLANNER_NAME,
  fmtTime,
  guestRequestLabel,
  minibarCatalog,
  minibarTotal,
  minibarText,
  type Room,
  wingLabel,
} from "@/lib/demo-data";
import {
  actorFor,
  demoNow,
  escalations,
  type HmsState,
  isReady,
  staffName,
  useHms,
} from "@/lib/hms-store";
import {
  engineTick,
  guestProfile,
  liveLine,
  presenceText,
  remainingMinutes,
  smart,
} from "@/lib/smart-engine";
import { cn } from "@/lib/utils";
import { type ArrivalRisk, arrivalRisk, riskLabel } from "./readiness";
import { Card } from "@/components/ui/card";

/* ───────────────────────── Engine driver ───────────────────────── */

/** Runs the event engine while the dashboard is open, and binds the presenter's SOS drill key (Alt+Shift+S). */
export function useSmartEngine() {
  useEffect(() => {
    engineTick();
    const timer = window.setInterval(engineTick, 4000);
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === "KeyS") {
        e.preventDefault();
        smart.triggerSos();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}

/* ───────────────────────── SOS ───────────────────────── */

function agoText(mins: number) {
  return mins <= 0 ? "just now" : `${mins} min ago`;
}

/** Top-of-page alert while any wristband SOS is open. Red border, icon and words, never colour alone. */
export function SosBanner() {
  const s = useHms();
  const actor = actorFor(s, "desktop");
  const open = s.sos.filter((a) => a.status !== "resolved");
  if (!open.length) return null;
  const now = demoNow(s);
  return (
    <div className="sos-stack" role="alert" aria-live="assertive">
      {open.map((a) => {
        const person = s.staff.find((p) => p.id === a.staffId);
        const room = a.room ? s.rooms.find((r) => r.number === a.room) : undefined;
        return (
          <section
            className={cn("sos-banner", a.status === "security" && "sos-banner-security")}
            key={a.id}
          >
            <span className="sos-icon">
              <Sos aria-hidden="true" />
            </span>
            <div className="sos-text">
              <strong>SOS · {person?.name ?? staffName(s, a.staffId)}</strong>
              <span>
                {room
                  ? `${wingLabel(room.floor)}, near Room ${room.number}`
                  : "Location: last wristband tap"}{" "}
                · {agoText(now - a.at)}
                {a.status === "security"
                  ? ` · security on the way since ${fmtTime(a.securityAt)}`
                  : ""}
                {a.calledAt !== undefined ? ` · called at ${fmtTime(a.calledAt)}` : ""}
              </span>
            </div>
            <div className="sos-actions">
              <Button
                variant="hmsSecondary"
                size="hmsSm"
                onClick={() => {
                  smart.sosCall(a.id, actor);
                  toast.success(
                    `Calling ${person?.name ?? "staff"}${person?.phone ? ` · ${person.phone}` : ""}`,
                    { duration: 2500 },
                  );
                }}
              >
                <Phone aria-hidden="true" /> Call
              </Button>
              {a.status === "active" ? (
                <Button
                  variant="hmsSecondary"
                  size="hmsSm"
                  onClick={() => {
                    smart.sosSecurity(a.id, actor);
                    toast.success(`Security sent to Room ${a.room}`, { duration: 2500 });
                  }}
                >
                  <Police aria-hidden="true" /> Send security
                </Button>
              ) : null}
              <Button
                variant="hmsPrimary"
                size="hmsSm"
                onClick={() => {
                  smart.sosResolve(a.id, actor);
                  toast.success("SOS resolved", { duration: 2500 });
                }}
              >
                <CheckCircle2 aria-hidden="true" /> Resolved
              </Button>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* ───────────────────────── Room-level pieces ───────────────────────── */

/** Small presence flag for an occupied room tile: icon + short word. */
export function PresenceTag({ s, room }: { s: HmsState; room: Room }) {
  if (room.occupancy !== "OCCUPIED" || room.dnd || !room.presence) return null;
  const mins = Math.max(0, demoNow(s) - room.presence.since);
  return (
    <span
      className={cn(
        "tile-presence",
        room.presence.inside ? "tile-presence-in" : "tile-presence-out",
      )}
      aria-hidden="true"
    >
      {room.presence.inside ? <PersonIn /> : <DoorOpen />}
      {room.presence.inside ? "In" : `Out ${mins >= 60 ? `${Math.floor(mins / 60)}h` : `${mins}m`}`}
    </span>
  );
}

const riskIcon: Record<ArrivalRisk, typeof Clock> = {
  ready: CheckCircle2,
  ontrack: Clock,
  tight: Timer,
  late: AlertTriangle,
};

/** "Ready by 13:40 · 92%" for a room with an arrival. */
export function PredictionChip({
  s,
  room,
  withLabel = false,
}: {
  s: HmsState;
  room: Room;
  withLabel?: boolean;
}) {
  const r = arrivalRisk(s, room);
  if (!r) return null;
  const Icon = riskIcon[r.risk];
  const text =
    r.risk === "ready"
      ? "Ready now"
      : r.readyAt === null
        ? "Can't predict · DND or blocked"
        : `Ready by ${fmtTime(r.readyAt)} · ${r.confidence}%`;
  return (
    <span className={cn("predict-chip", `predict-${r.risk}`)}>
      <Icon aria-hidden="true" /> {text}
      {withLabel && r.risk !== "ready" ? ` · ${riskLabel[r.risk]}` : ""}
    </span>
  );
}

/** Live sensor and wristband facts for the room drawer. */
export function RoomSignals({ s, room }: { s: HmsState; room: Room }) {
  const tapPerson = room.attendant ? s.bands[room.attendant] : undefined;
  const tappedHere = tapPerson?.lastTap?.room === room.number ? tapPerson.lastTap : undefined;
  return (
    <div className="room-signals">
      <span>
        <Sensors aria-hidden="true" /> {presenceText(s, room)}
      </span>
      {tappedHere && room.attendant ? (
        <span>
          <Watch aria-hidden="true" /> {staffName(s, room.attendant)} tapped {tappedHere.kind} at{" "}
          {fmtTime(tappedHere.at)} · {tapPerson?.band}
        </span>
      ) : null}
      {room.arrival ? <PredictionChip s={s} room={room} withLabel /> : null}
    </div>
  );
}

/** Minibar trays: what was taken, refill state for the manager, the charge for reception. */
export function MinibarBox({ s, room, canPost }: { s: HmsState; room: Room; canPost: boolean }) {
  const lines = room.minibar ?? [];
  if (!lines.length) return null;
  const total = minibarTotal(lines);
  const actor = actorFor(s, "desktop");
  const restockOpen = lines.filter((l) => !l.restocked);
  return (
    <Card asChild variant="inset"><div className="minibar-box">
      <LocalBar aria-hidden="true" />
      <div>
        <span className="ai-check-eyebrow">Minibar sensors</span>
        <strong>Taken today: {minibarText(lines)}</strong>
        <p>
          QAR {total} · {room.minibarPosted ? "posted to the bill" : "ready to post"}
          {restockOpen.length
            ? ` · restock ${minibarText(restockOpen)} on the next clean`
            : " · restocked"}
        </p>
        <ul className="minibar-lines">
          {lines.map((l, i) => (
            <li key={`${l.item}-${i}`}>
              {l.qty} × {minibarCatalog[l.item].label}{" "}
              <span>
                QAR {minibarCatalog[l.item].price * l.qty} · {fmtTime(l.at)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {canPost && !room.minibarPosted && room.occupancy === "OCCUPIED" ? (
        <Button
          variant="hmsSecondary"
          size="hmsSm"
          onClick={() => {
            smart.postMinibar(room.number, actor);
            toast.success(`QAR ${total} posted to Room ${room.number}`, { duration: 2500 });
          }}
        >
          <Receipt aria-hidden="true" /> Post to bill
        </Button>
      ) : null}
    </div></Card>
  );
}

/** "Guest likes" ribbon from the guest's past stays. */
export function GuestLikes({ s, room }: { s: HmsState; room: Room }) {
  const res = guestProfile(s, room);
  if (!res?.prefs?.length) return null;
  return (
    <Card asChild variant="inset"><div className="guest-likes">
      <Favorite aria-hidden="true" />
      <div>
        <span className="ai-check-eyebrow">
          Guest likes · {res.stays ? `${res.stays} past stays` : "returning guest"}
        </span>
        <strong>{res.guestName}</strong>
        <ul>
          {res.prefs.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
    </div></Card>
  );
}

/* ───────────────────────── Front Desk ───────────────────────── */

/** Today's arrivals with their predicted ready time and saved preferences. */
export function ArrivalsPanel({ onOpen }: { onOpen: (n: string) => void }) {
  const s = useHms();
  const rows = s.rooms
    .map((room) => ({ room, risk: arrivalRisk(s, room) }))
    .filter((x): x is typeof x & { risk: NonNullable<typeof x.risk> } => x.risk !== null && !x.room.queue)
    .sort((a, b) => a.risk.eta - b.risk.eta || a.room.number.localeCompare(b.room.number));
  const pending = rows.filter((x) => x.risk.risk !== "ready");
  const readyCount = rows.length - pending.length;
  return (
    <Card asChild padding="none"><section className="content-panel reception-arrivals">
      <div className="section-heading">
        <div>
          <h2>Arrivals today</h2>
          <p>
            {readyCount} rooms ready · {pending.length} being prepared
          </p>
        </div>
      </div>
      <div className="reception-card-body" tabIndex={0} role="region" aria-label="Arrivals today list">
      {pending.length ? <ul className="arrival-list">
        {pending.map(({ room }) => {
          const res = guestProfile(s, room);
          return (
            <li key={room.number}>
              <Button variant="hmsGhost" type="button" onClick={() => onOpen(room.number)}>
                <div>
                  <strong>
                    {room.vip ? <Crown aria-label="VIP" className="arrival-vip" /> : null}
                    {room.arrival?.guest}
                  </strong>
                  <span>
                    Room {room.number} · arrives {room.arrival?.eta}
                    {res?.prefs?.length ? ` · ${res.prefs.length} saved preferences` : ""}
                  </span>
                </div>
                <PredictionChip s={s} room={room} />
              </Button>
            </li>
          );
        })}
      </ul> : <EmptyState title={rows.length ? "All arrival rooms are ready" : "No arrivals today"} />}
      </div>
    </section></Card>
  );
}

/** Minibar charges reception can post before check-out. */
export function MinibarChargesPanel({ onOpen }: { onOpen: (n: string) => void }) {
  const s = useHms();
  const [all, setAll] = useState(false);
  const actor = actorFor(s, "desktop");
  const rooms = s.rooms.filter(
    (r) => r.occupancy === "OCCUPIED" && r.minibar?.length && !r.minibarPosted,
  );
  const total = rooms.reduce((sum, r) => sum + minibarTotal(r.minibar), 0);
  return (
    <Card asChild padding="none"><section className="content-panel reception-minibar">
      <div className="section-heading">
        <div>
          <h2>Minibar charges</h2>
          <p>
            {rooms.length
              ? `${rooms.length} rooms · QAR ${total} ready to post`
              : "Everything is on the bills."}
          </p>
        </div>
        {rooms.length > 1 ? (
          <Button
            variant="hmsSecondary"
            size="hmsSm"
            onClick={() => {
              rooms.forEach((r) => smart.postMinibar(r.number, actor));
              toast.success(`QAR ${total} posted to ${rooms.length} bills`, { duration: 2500 });
            }}
          >
            Post all
          </Button>
        ) : null}
      </div>
      <div className="reception-card-body" tabIndex={0} role="region" aria-label="Minibar charges list">
      {rooms.length ? (
        <ul className="minibar-list">
          {(all ? rooms : rooms.slice(0, 4)).map((r) => (
            <li key={r.number}>
              <Button
                variant="hmsGhost"
                type="button"
                className="request-room"
                aria-label={`Open room ${r.number}`}
                onClick={() => onOpen(r.number)}
              >
                {r.number}
              </Button>
              <div>
                <strong>{minibarText(r.minibar)}</strong>
                <span>{r.guest ?? "Guest"}</span>
              </div>
              <b>QAR {minibarTotal(r.minibar)}</b>
              <Button
                variant="hmsGhost"
                size="hmsSm"
                onClick={() => smart.postMinibar(r.number, actor)}
              >
                Post
              </Button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No minibar charges to post" />}
      {rooms.length > 4 ? (
        <Button variant="hmsGhost" size="hmsSm" onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${rooms.length}`}
        </Button>
      ) : null}
      </div>
    </section></Card>
  );
}

export function QrSourceTag() {
  return (
    <span className="qr-tag">
      <QrCode aria-hidden="true" /> Room QR
    </span>
  );
}

/* ───────────────────────── Assignments: autopilot ───────────────────────── */

export function AutopilotPanel() {
  const s = useHms();
  const actor = actorFor(s, "desktop");
  const [open, setOpen] = useState(false);
  const sorted = s.autopilot.moves.slice().sort((a, b) => b.at - a.at || b.id - a.id);
  const kept = sorted.filter((m) => !m.undone);
  const last = kept[0];
  const now = demoNow(s);
  const summary = kept.length
    ? `${kept.length} ${kept.length === 1 ? "room" : "rooms"} placed or moved today${last ? ` · last at ${fmtTime(last.at)}, Room ${last.room} to ${staffName(s, last.to).split(" ")[0]}` : ""}`
    : "No moves yet today";
  return (
    <Card asChild><section className={cn("content-panel autopilot-panel", !s.autopilot.on && "autopilot-off")}>
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="autopilot-bar">
          <h2>
            <AutoMode aria-hidden="true" /> Autopilot {s.autopilot.on ? "on" : "paused"}
          </h2>
          <CollapsibleTrigger asChild>
            <Button variant="hmsGhost" size="hmsSm" className="autopilot-summary" disabled={!sorted.length}>
              <span>
                {summary}
                {s.autopilot.on ? ` · next check ${fmtTime(Math.max(now, s.autopilot.lastRebalance + 15))}` : " · you're assigning by hand"}
              </span>
              {sorted.length ? open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" /> : null}
            </Button>
          </CollapsibleTrigger>
          <div className="toolbar-actions">
            <Button
              variant="hmsGhost"
              size="hmsMd"
              onClick={() => {
                const r = smart.runAutopilot(actor);
                toast.success(
                  r.moved
                    ? `Moved ${r.moved.room} to ${r.moved.to} · ${r.moved.reason}`
                    : r.assigned
                      ? `${r.assigned} rooms assigned`
                      : "Lists are balanced",
                  { duration: 3000 },
                );
              }}
            >
              <Sparkles aria-hidden="true" /> Rebalance now
            </Button>
            <Button
              variant={s.autopilot.on ? "hmsSecondary" : "hmsPrimary"}
              size="hmsMd"
              onClick={() => smart.setAutopilot(!s.autopilot.on, actor)}
              aria-pressed={s.autopilot.on}
            >
              {s.autopilot.on ? (
                <>
                  <Pause aria-hidden="true" /> Pause autopilot
                </>
              ) : (
                <>
                  <Play aria-hidden="true" /> Turn on autopilot
                </>
              )}
            </Button>
          </div>
        </div>
        <CollapsibleContent>
          <p className="autopilot-rules">
            {AI_PLANNER_NAME} built today's plan at 07:30 by workload, wing and VIP arrivals. Every 15 minutes it moves
            one room from whoever is behind to someone with time to spare. A room it moved stays put for the rest of the
            shift, and rooms you place yourself are never moved.
          </p>
          <ul className="autopilot-feed">
            {sorted.map((m) => (
              <li key={m.id} className={cn(m.undone && "autopilot-undone")}>
                <time>{fmtTime(m.at)}</time>
                <div>
                  <strong>
                    {m.from
                      ? `Moved Room ${m.room} from ${staffName(s, m.from)} to ${staffName(s, m.to)}`
                      : `Assigned Room ${m.room} to ${staffName(s, m.to)}`}
                  </strong>
                  <span>
                    {m.reason}
                    {m.undone ? " · undone" : ""}
                  </span>
                </div>
                {!m.undone && s.rooms.find((r) => r.number === m.room)?.hk === "DIRTY" ? (
                  <Button
                    variant="hmsGhost"
                    size="hmsSm"
                    onClick={() => {
                      smart.undoMove(m.id, actor);
                      toast.success(
                        `Room ${m.room} back to ${m.from ? staffName(s, m.from) : "unassigned"}`,
                        { duration: 2500 },
                      );
                    }}
                  >
                    <Undo aria-hidden="true" /> Undo
                  </Button>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </section></Card>
  );
}

/* ───────────────────────── Live Board: morning briefing ───────────────────────── */

function useTyped(text: string, key: string, speed = 9) {
  // Starts empty on server and client alike (no hydration mismatch); types once per browser session.
  const [shown, setShown] = useState(0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(key)) setSeen(true);
    } catch {
      setSeen(true);
    }
  }, [key]);
  useEffect(() => {
    if (seen || shown >= text.length) {
      try {
        window.sessionStorage.setItem(key, "1");
      } catch {
        // optional
      }
      return;
    }
    const t = window.setTimeout(() => setShown((n) => Math.min(text.length, n + 3)), speed);
    return () => window.clearTimeout(t);
  }, [seen, shown, text.length, key, speed]);
  return seen || shown >= text.length ? text : text.slice(0, shown);
}

function briefingLines(s: HmsState) {
  const arrivals = s.rooms.filter((r) => r.arrival);
  const vips = arrivals.filter((r) => r.vip);
  const returning = arrivals.filter((r) => guestProfile(s, r)?.prefs?.length);
  const sellable = s.rooms.filter((r) => !r.block);
  const ready = s.rooms.filter((r) => isReady(s, r)).length;
  const risky = arrivals.filter((r) => !r.queue && arrivalRisk(s, r)?.risk === "late");
  const waiting = s.rooms.filter((r) => r.queue);
  const dnd = escalations(s).filter((e) => e.kind === "DND_WELFARE");
  const attendants = s.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const moves = s.autopilot.moves.filter((m) => !m.undone).length;
  return [
    `${arrivals.length} arrivals today${vips.length ? `, ${vips.length} VIP (${vips.map((r) => r.arrival?.guest).join(", ")})` : ""}. ${returning.length} returning guests have saved preferences; their rooms show a "Guest likes" note.`,
    `${ready} of ${sellable.length} rooms are ready. ${risky.length ? `${risky.length} arrival${risky.length > 1 ? "s" : ""} may miss the time: ${risky.map((r) => `Room ${r.number} (${r.arrival?.eta})`).join(", ")}.` : "Every booked arrival is on track."}${waiting.length ? ` ${waiting.length} guest${waiting.length > 1 ? "s are" : " is"} waiting in the lobby; their rooms are first on every list.` : ""}`,
    `${attendants.length} attendants on shift, wristbands paired at the staff entrance. Autopilot made ${moves} assignment moves so far.`,
    `${dnd.length ? `${dnd.length} room${dnd.length > 1 ? "s have" : " has"} had Do Not Disturb for over 24 hours: welfare check needed. ` : ""}Weather: sunny, 34°C, light north wind. No sandstorm expected.`,
  ];
}

export function MorningBriefing() {
  const s = useHms();
  const [open, setOpen] = useState(true);
  const lines = briefingLines(s);
  const full = lines.join("\n");
  const typed = useTyped(full, "riwaq-briefing-typed");
  return (
    <Card asChild><section className="briefing-card" aria-label="Morning briefing">
      <header>
        <span className="briefing-mark">
          <Sunny aria-hidden="true" />
        </span>
        <div>
          <h2>Today at Marsa Dhahab</h2>
          <p>
            Morning briefing by Marsa AI · written 07:00 · numbers live at {fmtTime(demoNow(s))}
          </p>
        </div>
        <Button
          variant="hmsGhost"
          size="hmsSm"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? "Hide" : "Show"}
        </Button>
      </header>
      {open ? (
        <ol className="briefing-lines">
          {typed.split("\n").map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
      ) : null}
    </section></Card>
  );
}

/* ───────────────────────── AI assistant ───────────────────────── */

type Answer = {
  text: string;
  rows?: { label: string; value: string; room?: string | undefined }[] | undefined;
  actions?: { label: string; run: () => string }[] | undefined;
};
type Msg = { id: number; from: "you" | "ai"; text: string; answer?: Answer | undefined };

const SUGGESTED = [
  "Which rooms will miss check-in?",
  "Who is behind today?",
  "Summarise today",
  "Where is Priya?",
  "Minibar charges to post",
  "Guest requests from rooms",
];

function answer(s: HmsState, q: string, actor: string): Answer {
  const text = q.toLowerCase();
  const now = demoNow(s);
  const attendants = s.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const named = attendants.find((p) => text.includes(p.name.split(" ")[0]!.toLowerCase()));
  if (named || /where is|where's/.test(text)) {
    if (!named) return { text: 'Tell me who: for example "Where is Maria?".' };
    const line = liveLine(s, named.id);
    const band = s.bands[named.id];
    return {
      text: `${named.name}: ${line.text}. Wristband ${band?.band ?? "—"}, paired at ${fmtTime(band?.pairedAt)}. ${Math.round(remainingMinutes(s, named.id))} minutes of work left on the list.`,
      rows: s.rooms
        .filter((r) => r.attendant === named.id && r.hk === "DIRTY")
        .slice(0, 6)
        .map((r) => ({
          label: `Room ${r.number}`,
          value: r.occupancy === "OCCUPIED" ? "stayover" : "departure",
          room: r.number,
        })),
    };
  }
  if (/miss|late|risk|check.?in|arriv/.test(text)) {
    const rows = s.rooms
      .map((r) => ({ r, risk: arrivalRisk(s, r) }))
      .filter((x) => x.risk && (x.risk.risk === "late" || x.risk.risk === "tight"))
      .sort((a, b) => a.risk!.eta - b.risk!.eta);
    if (!rows.length)
      return {
        text: "Every arrival today is on track. I'll flag one the moment its predicted ready time passes the guest's arrival.",
      };
    return {
      text: `${rows.length} arrival${rows.length > 1 ? "s are" : " is"} at risk. Fix moves the room to the front of the fastest free housekeeper's list.`,
      rows: rows.map(({ r, risk }) => ({
        label: `Room ${r.number} · ${r.arrival?.guest}`,
        value: `arrives ${fmtTime(risk!.eta)} · ${risk!.readyAt === null ? "DND/blocked" : `ready ${fmtTime(risk!.readyAt)}`}`,
        room: r.number,
      })),
      actions: [
        {
          label: `Fix all ${rows.length}`,
          run: () => {
            rows.forEach(({ r }) => smart.rushRoom(r.number, actor));
            return `Rushed ${rows.length} rooms.`;
          },
        },
      ],
    };
  }
  if (/behind|overload|busy|workload|rebalanc|balanc|who/.test(text)) {
    const load = attendants
      .map((p) => ({ p, rem: Math.round(remainingMinutes(s, p.id)) }))
      .sort((a, b) => b.rem - a.rem);
    const top = load[0];
    const low = load[load.length - 1];
    return {
      text:
        top && low
          ? `${top.p.name} has the most left (${top.rem} min); ${low.p.name} the least (${low.rem} min). ${top.rem - low.rem >= 40 ? "That gap is worth a rebalance." : "The gap is small; autopilot is keeping it balanced."}`
          : "No attendants on shift.",
      rows: load.map(({ p, rem }) => ({
        label: p.name,
        value: `${rem} min left · ${liveLine(s, p.id).text}`,
      })),
      actions: [
        {
          label: "Rebalance now",
          run: () => {
            const r = smart.runAutopilot(actor);
            return r.moved
              ? `Moved Room ${r.moved.room} from ${r.moved.from} to ${r.moved.to}.`
              : "Lists are already balanced.";
          },
        },
      ],
    };
  }
  if (/minibar|charge|bill/.test(text)) {
    const rooms = s.rooms.filter((r) => r.minibar?.length);
    const open = rooms.filter((r) => !r.minibarPosted && r.occupancy === "OCCUPIED");
    return {
      text: `The minibar trays reported items in ${rooms.length} rooms today. ${open.length} bills (QAR ${open.reduce((t, r) => t + minibarTotal(r.minibar), 0)}) are ready to post; the rest post on check-out.`,
      rows: open.map((r) => ({
        label: `Room ${r.number}`,
        value: `${minibarText(r.minibar)} · QAR ${minibarTotal(r.minibar)}`,
        room: r.number,
      })),
      actions: open.length
        ? [
            {
              label: "Post all to bills",
              run: () => {
                open.forEach((r) => smart.postMinibar(r.number, actor));
                return `Posted ${open.length} bills.`;
              },
            },
          ]
        : undefined,
    };
  }
  if (/request|qr|ask|towel/.test(text)) {
    const list = s.requests.filter((q) => q.source === "guest");
    const openReq = list.filter((q) => q.status === "pending" || q.status === "acknowledged");
    return {
      text: `Guests sent ${list.length} requests from the in-room QR page today; ${openReq.length} still open.`,
      rows: list.slice(0, 8).map((q) => ({
        label: `Room ${q.room} · ${guestRequestLabel[q.type]}`,
        value: `${fmtTime(q.requestedAt)} · ${q.status === "pending" ? "sent" : q.status === "acknowledged" ? "on the way" : q.status}`,
        room: q.room,
      })),
    };
  }
  if (/vip/.test(text)) {
    const vips = s.rooms.filter((r) => r.vip && r.arrival);
    return {
      text: `${vips.length} VIP arrivals today.`,
      rows: vips.map((r) => ({
        label: `${r.arrival?.guest}`,
        value: `Room ${r.number} · ${r.arrival?.eta}${r.note ? ` · ${r.note}` : ""}`,
        room: r.number,
      })),
    };
  }
  if (/sos|safe|security/.test(text)) {
    const open = s.sos.filter((a) => a.status !== "resolved");
    return {
      text: open.length
        ? `${open.length} SOS open: ${open.map((a) => `${staffName(s, a.staffId)} near Room ${a.room}`).join(", ")}.`
        : `No open SOS. ${s.sos.length ? `${s.sos.length} resolved today.` : "None today."}`,
    };
  }
  if (/summar|today|status|overview|how are|ready|brief/.test(text)) {
    const sellable = s.rooms.filter((r) => !r.block).length;
    const ready = s.rooms.filter((r) => isReady(s, r)).length;
    const cleaning = s.rooms.filter((r) => r.hk === "IN_PROGRESS" || r.hk === "PAUSED").length;
    const dirty = s.rooms.filter((r) => r.hk === "DIRTY" && !r.block).length;
    const done = s.events.filter((e) => e.type === "AI_INSPECTION_PASSED").length;
    return {
      text: `At ${fmtTime(now)}: ${ready} of ${sellable} rooms ready, ${cleaning} being cleaned, ${dirty} still to do. ${done} rooms passed AI photo inspection today. ${s.rooms.filter((r) => r.queue).length} guests waiting in the lobby.`,
      rows: [
        { label: "Arrivals today", value: String(s.rooms.filter((r) => r.arrival).length) },
        {
          label: "Guests out of their rooms",
          value: String(
            s.rooms.filter((r) => r.occupancy === "OCCUPIED" && r.presence && !r.presence.inside)
              .length,
          ),
        },
        {
          label: "Autopilot moves",
          value: String(s.autopilot.moves.filter((m) => !m.undone).length),
        },
      ],
    };
  }
  return {
    text: "I can help with rooms, arrivals, staff, minibar, guest requests and safety. Try one of the suggestions below.",
  };
}

function TypedText({ text, animate }: { text: string; animate: boolean }) {
  const [n, setN] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (n >= text.length) return;
    const t = window.setTimeout(() => setN((v) => Math.min(text.length, v + 2)), 12);
    return () => window.clearTimeout(t);
  }, [n, text.length]);
  return (
    <p>
      {text.slice(0, n)}
      {n < text.length ? <span className="typing-caret" aria-hidden="true" /> : null}
    </p>
  );
}

export function AssistantButton({
  onPhoto = false,
  onOpenRoom,
}: {
  onPhoto?: boolean;
  onOpenRoom: (n: string) => void;
}) {
  const s = useHms();
  const [open, setOpen] = useState(false);
  if (s.desktopPersona !== "Manager") return null;
  return (
    <>
      <button
        type="button"
        className={cn("assistant-trigger", onPhoto && "assistant-trigger-photo")}
        onClick={() => setOpen(true)}
        aria-label="Ask Marsa AI"
      >
        <Sparkles aria-hidden="true" /> <span>Ask Marsa AI</span>
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="assistant-sheet w-full p-0 sm:max-w-[460px]"
          data-platform="desktop"
        >
          {open ? (
            <AssistantChat
              onOpenRoom={(n) => {
                setOpen(false);
                onOpenRoom(n);
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function AssistantChat({ onOpenRoom }: { onOpenRoom: (n: string) => void }) {
  const s = useHms();
  const actor = actorFor(s, "desktop");
  const me = s.staff.find((p) => p.id === actor);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const seq = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [msgs.length]);
  const ask = (q: string) => {
    const question = q.trim();
    if (!question) return;
    const a = answer(s, question, actor);
    seq.current += 2;
    setMsgs((cur) => [
      ...cur,
      { id: seq.current - 1, from: "you", text: question },
      { id: seq.current, from: "ai", text: a.text, answer: a },
    ]);
    setDraft("");
  };
  const lastAi = useMemo(() => [...msgs].reverse().find((m) => m.from === "ai")?.id, [msgs]);
  return (
    <div className="assistant">
      <header className="assistant-head">
        <span className="assistant-mark">
          <Sparkles aria-hidden="true" />
        </span>
        <div>
          <SheetTitle>Marsa AI</SheetTitle>
          <SheetDescription>Answers from the live board, wristbands and sensors.</SheetDescription>
        </div>
      </header>
      <div className="assistant-log" aria-live="polite">
        {msgs.length === 0 ? (
          <div className="assistant-hello">
            <strong>Hello {me?.name.split(" ")[0] ?? ""}, what do you need to know?</strong>
            <p>Ask in your own words, or pick one:</p>
          </div>
        ) : null}
        {msgs.map((m) => (
          <article
            key={m.id}
            className={cn("assistant-msg", m.from === "you" ? "assistant-you" : "assistant-ai")}
          >
            {m.from === "you" ? (
              <p>{m.text}</p>
            ) : (
              <TypedText text={m.text} animate={m.id === lastAi} />
            )}
            {m.answer?.rows?.length ? (
              <ul className="assistant-rows">
                {m.answer.rows.map((r, i) => (
                  <li key={i}>
                    {r.room ? (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => onOpenRoom(r.room!)}
                      >
                        {r.label}
                      </button>
                    ) : (
                      <b>{r.label}</b>
                    )}
                    <span>{r.value}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {m.answer?.actions?.length ? (
              <div className="assistant-actions">
                {m.answer.actions.map((act) => (
                  <Button
                    key={act.label}
                    variant="hmsPrimary"
                    size="hmsSm"
                    onClick={() => toast.success(act.run(), { duration: 3000 })}
                  >
                    {act.label}
                  </Button>
                ))}
              </div>
            ) : null}
          </article>
        ))}
        <div ref={endRef} />
      </div>
      <div className="assistant-suggest">
        {SUGGESTED.map((q) => (
          <button type="button" key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        className="assistant-input"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <TextField
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about rooms, staff, arrivals…"
          aria-label="Ask Marsa AI"
        />
        <Button
          type="submit"
          variant="hmsPrimary"
          size="hmsIcon"
          aria-label="Send"
          disabled={!draft.trim()}
        >
          <ArrowUp aria-hidden="true" />
        </Button>
        {msgs.length ? (
          <Button
            type="button"
            variant="hmsGhost"
            size="hmsIcon"
            aria-label="Clear chat"
            onClick={() => setMsgs([])}
          >
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </form>
    </div>
  );
}
