import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BedDouble,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Crown,
  LogIn,
  LogOut,
  Plus,
  Search,
  Wrench,
  X,
  Zap,
} from "./msym";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  addDays,
  daysBetween,
  DEMO_DATE,
  fmtDay,
  isWeekendNight,
  type Reservation,
  type Room,
  ROOM_TYPES,
  type RoomType,
  wingLabel,
  wingShort,
} from "@/lib/demo-data";
import {
  displayStatus,
  holdsInventory,
  type HmsState,
  resEnd,
  roomConflicts,
  sellableOn,
  useHms,
} from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { barMeta, barState, BookingLayer, bookingUi, useBookingUi } from "./booking-dialogs";
import { QueueGuestDialog } from "./desktop-dialogs";
import { DesktopShell, useDesktop } from "./desktop-shell";
import { ReceptionPanels } from "./desktop-pages";
import { StatusChip } from "./status";

export function FrontDeskPage() {
  return (
    <DesktopShell title="Front Desk" eyebrow="Room calendar · book, change and check guests in and out">
      <FrontDeskContent />
      <BookingLayer />
    </DesktopShell>
  );
}

const DAYS = 14;
const ROOM_COL = 196;
const ROW_H = 38;
type Focus = "all" | "arrivals" | "departures" | "inhouse" | "free";

/* ───────────────────────── Page ───────────────────────── */

function FrontDeskContent() {
  const s = useHms();
  const { openRoom } = useDesktop();
  const [focus, setFocus] = useState<Focus>("all");
  const [queueOpen, setQueueOpen] = useState(false);
  const today = DEMO_DATE;

  const arrivalsDue = s.reservations.filter((r) => r.status === "expected" && r.arrivalDate <= today);
  const arrivedToday = s.reservations.filter((r) => r.status === "checked_in" && r.arrivalDate === today && (r.checkedInAt ?? -1) >= 0);
  const departuresDue = s.reservations.filter((r) => r.status === "checked_in" && resEnd(r) <= today);
  const departedToday = s.reservations.filter((r) => r.status === "checked_out" && resEnd(r) === today);
  const inHouse = s.rooms.filter((r) => r.occupancy === "OCCUPIED").length;
  const sellableTonight = sellableOn(s, null, today);
  const blocked = s.rooms.filter((r) => r.block).length;
  const soldTonight = s.reservations.filter((r) => holdsInventory(r) && r.arrivalDate <= today && resEnd(r) > today).length;
  const occupancy = Math.round((soldTonight / Math.max(1, s.rooms.length - blocked)) * 100);

  const tiles: { key: Focus; label: string; value: number; hint: string; icon: typeof LogIn }[] = [
    { key: "arrivals", label: "Arrivals today", value: arrivalsDue.length + arrivedToday.length, hint: `${arrivedToday.length} checked in · ${arrivalsDue.length} to come`, icon: LogIn },
    { key: "departures", label: "Departures today", value: departuresDue.length + departedToday.length, hint: `${departedToday.length} left · ${departuresDue.length} still in`, icon: LogOut },
    { key: "inhouse", label: "In house", value: inHouse, hint: "rooms occupied now", icon: BedDouble },
    {
      key: "free",
      label: "Free tonight",
      value: sellableTonight,
      hint: ROOM_TYPES.map((t) => `${sellableOn(s, t, today)} ${{ Standard: "Std", Deluxe: "Dlx", Suite: "Suite" }[t]}`).join(" · "),
      icon: CalendarDays,
    },
  ];

  return (
    <>
      <div className="fd-kpis" role="radiogroup" aria-label="Focus the calendar">
        {tiles.map((t) => {
          const I = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={focus === t.key}
              className={cn("res-summary-item", focus === t.key && "res-summary-on")}
              onClick={() => setFocus(focus === t.key ? "all" : t.key)}
            >
              <span className="res-summary-icon"><I aria-hidden="true" /></span>
              <span className="res-summary-text">
                <strong>{t.value}</strong>
                <span>{t.label}</span>
                <small>{t.hint}</small>
              </span>
            </button>
          );
        })}
        <div className="fd-occ" aria-label={`Occupancy tonight ${occupancy}%`}>
          <span>Occupancy tonight</span>
          <strong>{occupancy}%</strong>
          <div className="fd-occ-bar"><i style={{ width: `${occupancy}%` }} /></div>
          <small>{soldTonight} of {s.rooms.length - blocked} rooms · {blocked} out of order</small>
        </div>
      </div>

      <Calendar s={s} focus={focus} onClearFocus={() => setFocus("all")} onOpenRoom={openRoom} onQueue={() => setQueueOpen(true)} />

      <ReceptionPanels />
      <QueueGuestDialog open={queueOpen} onOpenChange={setQueueOpen} />
    </>
  );
}

/* ───────────────────────── Calendar (tape chart) ───────────────────────── */

type Drag =
  | { kind: "select"; room: string; from: number; to: number; x0: number }
  | { kind: "move" | "resize"; res: Reservation; x0: number; y0: number; dx: number; room: string | null; moved: boolean };

function Calendar({
  s,
  focus,
  onClearFocus,
  onOpenRoom,
  onQueue,
}: {
  s: HmsState;
  focus: Focus;
  onClearFocus: () => void;
  onOpenRoom: (n: string) => void;
  onQueue: () => void;
}) {
  const today = DEMO_DATE;
  const ui = useBookingUi();
  const [start, setStart] = useState(addDays(today, -1));
  const [wing, setWing] = useState<number | 0>(0);
  const [type, setType] = useState<RoomType | "">("");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [dw, setDw] = useState(64);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const daysRef = useRef<HTMLDivElement>(null);
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(start, i)), [start]);
  const end = addDays(start, DAYS);

  // Fit the two weeks to the panel width.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const fit = () => setDw(Math.max(54, Math.floor((el.clientWidth - ROOM_COL - 2) / DAYS)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Availability check asked to show dates: bring them into view.
  useEffect(() => {
    if (!ui.highlight) return;
    const h = ui.highlight;
    if (h.from < start || addDays(h.from, h.nights) > end) setStart(addDays(h.from, -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.highlight]);

  // Opened from the Reservations list: scroll to the booking and open it.
  useEffect(() => {
    if (!ui.focusRes) return;
    const res = s.reservations.find((r) => r.id === ui.focusRes);
    bookingUi.focus(null);
    if (!res) return;
    setStart(addDays(res.arrivalDate < today ? res.arrivalDate : today, -1));
    onClearFocus();
    setWing(0);
    setType("");
    setQuery("");
    bookingUi.openSheet(res.id);
    window.setTimeout(() => {
      document.querySelector(`[data-res="${res.id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.focusRes]);

  /* ── Data for the window ── */
  const byRoom = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const r of s.reservations) {
      if (!r.roomId || r.status === "cancelled" || r.status === "no_show") continue;
      if (r.arrivalDate >= end || resEnd(r) < start) continue;
      if (r.status === "checked_out" && resEnd(r) < today) continue;
      const list = map.get(r.roomId) ?? [];
      list.push(r);
      map.set(r.roomId, list);
    }
    return map;
  }, [s.reservations, start, end, today]);

  const unplaced = useMemo(
    () => s.reservations.filter((r) => r.status === "expected" && !r.roomId && r.arrivalDate < end && resEnd(r) > start && (!type || r.roomType === type)),
    [s.reservations, start, end, type],
  );
  const lanes = useMemo(() => packLanes(unplaced), [unplaced]);

  const q = query.trim().toLowerCase();
  const matches = (r: Reservation) => !q || r.guestName.toLowerCase().includes(q) || r.code.toLowerCase().includes(q) || r.phone.replace(/\s/g, "").includes(q.replace(/\s/g, ""));
  const roomVisible = (room: Room) => {
    if (wing && room.floor !== wing) return false;
    if (type && room.type !== type) return false;
    const list = byRoom.get(room.number) ?? [];
    if (q && !room.number.includes(q) && !list.some(matches)) return false;
    if (focus === "arrivals") return list.some((r) => (r.status === "expected" && r.arrivalDate <= today) || (r.status === "checked_in" && r.arrivalDate === today));
    if (focus === "departures") return list.some((r) => (r.status === "checked_in" || r.status === "checked_out") && resEnd(r) === today);
    if (focus === "inhouse") return room.occupancy === "OCCUPIED";
    if (focus === "free") return roomConflicts(s, room.number, today, 1).free && room.occupancy === "VACANT";
    return true;
  };
  const wings = [1, 2, 3, 4, 5].map((f) => ({ floor: f, rooms: s.rooms.filter((r) => r.floor === f && roomVisible(r)) })).filter((g) => g.rooms.length);
  const shownRooms = wings.reduce((n, g) => n + g.rooms.length, 0);

  /* ── Geometry ── */
  const dayAt = (clientX: number) => {
    const left = daysRef.current?.getBoundingClientRect().left ?? 0;
    return Math.floor((clientX - left) / dw);
  };
  const roomAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-room]");
    return el ? el.dataset["room"] || null : undefined;
  };

  /* ── Pointer interactions ── */
  const begin = (d: Drag) => {
    dragRef.current = d;
    setDrag(d);
    const move = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      let next: Drag;
      if (cur.kind === "select") {
        next = { ...cur, to: Math.max(0, Math.min(DAYS - 1, dayAt(e.clientX))) };
      } else {
        const dx = Math.round((e.clientX - cur.x0) / dw);
        const over = roomAt(e.clientX, e.clientY);
        const moved = cur.moved || Math.abs(e.clientX - cur.x0) > 4 || Math.abs(e.clientY - cur.y0) > 4;
        next = { ...cur, dx, room: cur.kind === "move" && over !== undefined ? over : cur.room, moved };
      }
      dragRef.current = next;
      setDrag(next);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const cur = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (cur) finish(cur);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const proposalOf = (d: Extract<Drag, { kind: "move" | "resize" }>) => {
    const r = d.res;
    if (d.kind === "resize") {
      const minNights = r.status === "checked_in" ? Math.max(1, daysBetween(r.arrivalDate, today)) : 1;
      return { arrivalDate: r.arrivalDate, nights: Math.max(minNights, r.nights + d.dx), roomId: r.roomId };
    }
    const arrival = r.status === "checked_in" ? r.arrivalDate : addDays(r.arrivalDate, d.dx);
    return { arrivalDate: arrival, nights: r.nights, roomId: d.room };
  };
  const proposalOk = (d: Extract<Drag, { kind: "move" | "resize" }>) => {
    const p = proposalOf(d);
    if (d.res.status === "expected" && p.arrivalDate < today) return false;
    if (!p.roomId) return d.res.status === "expected";
    return roomConflicts(s, p.roomId, p.arrivalDate, p.nights, d.res.id).free;
  };

  const finish = (d: Drag) => {
    if (d.kind === "select") {
      const from = Math.min(d.from, d.to);
      const to = Math.max(d.from, d.to);
      const arrival = addDays(start, from);
      const nights = to - from + 1;
      if (arrival < today) return void toast.error("Pick dates from today on", { duration: 2500 });
      const c = roomConflicts(s, d.room, arrival, nights);
      if (!c.free) return void toast.error(`Room ${d.room} is taken on part of those nights`, { duration: 2500 });
      bookingUi.open({ kind: "new", prefill: { arrivalDate: arrival, nights, roomId: d.room } });
      return;
    }
    if (!d.moved) return void bookingUi.openSheet(d.res.id);
    const p = proposalOf(d);
    const same = p.arrivalDate === d.res.arrivalDate && p.nights === d.res.nights && p.roomId === d.res.roomId;
    if (same) return;
    if (d.res.status === "expected" && p.arrivalDate < today) return void toast.error("A booking can't move into the past", { duration: 2500 });
    bookingUi.open({ kind: "change", id: d.res.id, proposal: { arrivalDate: p.arrivalDate, nights: p.nights, roomId: p.roomId } });
  };

  const onRowDown = (e: React.PointerEvent, room: Room) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest(".tc-bar")) return;
    const idx = dayAt(e.clientX);
    if (idx < 0 || idx >= DAYS) return;
    e.preventDefault();
    begin({ kind: "select", room: room.number, from: idx, to: idx, x0: e.clientX });
  };
  const onBarDown = (e: React.PointerEvent, res: Reservation) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const resize = (e.target as HTMLElement).classList.contains("tc-handle");
    const locked = res.status === "checked_out";
    if (locked) return void bookingUi.openSheet(res.id);
    begin({ kind: resize ? "resize" : "move", res, x0: e.clientX, y0: e.clientY, dx: 0, room: res.roomId, moved: false });
  };

  /* ── Rendering helpers ── */
  const barBox = (arrival: string, nights: number) => {
    const a = daysBetween(start, arrival) + 0.5;
    const b = daysBetween(start, addDays(arrival, nights)) + 0.5;
    const left = Math.max(0, a) * dw;
    const right = Math.min(DAYS, b) * dw;
    return { left, width: Math.max(0, right - left), clipL: a < 0, clipR: b > DAYS };
  };

  const ghostFor = (roomNo: string | null) => {
    if (!drag) return null;
    if (drag.kind === "select") {
      if (drag.room !== roomNo) return null;
      const from = Math.min(drag.from, drag.to);
      const nights = Math.abs(drag.to - drag.from) + 1;
      const arrival = addDays(start, from);
      const ok = arrival >= today && roomConflicts(s, drag.room, arrival, nights).free;
      return (
        <div className={cn("tc-ghost tc-select", !ok && "tc-ghost-bad")} style={{ left: from * dw + 2, width: nights * dw - 4 }}>
          {ok ? `${nights} night${nights > 1 ? "s" : ""} · New booking` : "Taken"}
        </div>
      );
    }
    if (!drag.moved) return null;
    const p = proposalOf(drag);
    if ((p.roomId ?? null) !== roomNo) return null;
    const box = barBox(p.arrivalDate, p.nights);
    const ok = proposalOk(drag);
    return (
      <div className={cn("tc-ghost", !ok && "tc-ghost-bad")} style={{ left: box.left, width: box.width }}>
        {fmtDay(p.arrivalDate)} → {fmtDay(addDays(p.arrivalDate, p.nights))} · {p.nights}n
      </div>
    );
  };

  const renderBar = (r: Reservation) => {
    const box = barBox(r.arrivalDate, r.nights);
    if (box.width <= 0) return null;
    const st = barState(s, r);
    const meta = barMeta[st];
    const I = meta.icon;
    const dragging = drag && drag.kind !== "select" && drag.res.id === r.id && drag.moved;
    const dim = q ? !matches(r) : false;
    const label = `${r.guestName}, ${meta.label}, ${fmtDay(r.arrivalDate)} to ${fmtDay(resEnd(r))}, ${r.nights} night${r.nights > 1 ? "s" : ""}${r.vip ? ", VIP" : ""}`;
    return (
      <button
        key={r.id}
        type="button"
        data-res={r.id}
        className={cn("tc-bar", `bar-${st}`, box.clipL && "tc-clip-l", box.clipR && "tc-clip-r", dragging && "tc-bar-dragging", dim && "tc-bar-dim", ui.sheet === r.id && "tc-bar-on")}
        style={{ left: box.left + 1, width: box.width - 2 }}
        title={label}
        aria-label={label}
        onPointerDown={(e) => onBarDown(e, r)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            bookingUi.openSheet(r.id);
          }
        }}
      >
        <I aria-hidden="true" />
        <span>{r.guestName.replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.|Sheikh) /, "")}</span>
        {r.vip ? <Crown aria-hidden="true" className="tc-vip" /> : null}
        {r.status !== "checked_out" ? <i className="tc-handle" aria-hidden="true" /> : null}
      </button>
    );
  };

  const hl = ui.highlight;
  const hlBox = hl ? { left: Math.max(0, daysBetween(start, hl.from)) * dw, right: Math.min(DAYS, daysBetween(start, addDays(hl.from, hl.nights))) * dw } : null;
  const todayIdx = daysBetween(start, today);

  return (
    <section className="content-panel tc-panel">
      <div className="tc-toolbar">
        <div className="tc-nav">
          <Button variant="hmsGhost" size="hmsSm" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}>
            <ChevronRight aria-hidden="true" className="flip-x" />
          </Button>
          <Button variant="hmsGhost" size="hmsSm" onClick={() => setStart(addDays(today, -1))}>Today</Button>
          <Button variant="hmsGhost" size="hmsSm" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}>
            <ChevronRight aria-hidden="true" />
          </Button>
          <label className="tc-jump">
            <span className="sr-only">Go to date</span>
            <input type="date" value={start} onChange={(e) => e.target.value && setStart(addDays(e.target.value, -1))} />
          </label>
          <strong className="tc-range">{fmtDay(start)} – {fmtDay(addDays(start, DAYS - 1))}</strong>
        </div>
        <div className="toolbar-actions tc-actions">
          <label className="room-search tc-search">
            <Search aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Guest, code or room" aria-label="Find a guest or room" />
          </label>
          <select className="tc-select-input" value={wing} onChange={(e) => setWing(Number(e.target.value))} aria-label="Wing">
            <option value={0}>All wings</option>
            {[1, 2, 3, 4, 5].map((f) => (
              <option key={f} value={f}>{wingShort(f)}</option>
            ))}
          </select>
          <select className="tc-select-input" value={type} onChange={(e) => setType(e.target.value as RoomType | "")} aria-label="Room type">
            <option value="">All types</option>
            {ROOM_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <Button variant="hmsGhost" size="hmsMd" onClick={onQueue}><Zap aria-hidden="true" /> Guest waiting</Button>
          <Button variant="hmsSecondary" size="hmsMd" onClick={() => bookingUi.open({ kind: "availability" })}>
            <CalendarDays aria-hidden="true" /> Check availability
          </Button>
          <Button variant="hmsPrimary" size="hmsMd" onClick={() => bookingUi.open({ kind: "new", prefill: {} })}>
            <Plus aria-hidden="true" /> New booking
          </Button>
        </div>
      </div>

      <div className="tc-legend" aria-label="Key">
        {(["arriving", "inhouse", "departing", "booked", "late", "out"] as const).map((k) => {
          const I = barMeta[k].icon;
          return (
            <span key={k} className={cn("tc-key", `bar-${k}`)}>
              <I aria-hidden="true" /> {barMeta[k].label}
            </span>
          );
        })}
        <span className="tc-key bar-blocked"><Wrench aria-hidden="true" /> Out of order</span>
        <span className="tc-key tc-key-vip"><Crown aria-hidden="true" /> VIP</span>
        <span className="tc-tip">Drag across empty days to book · drag a booking to move it · drag its end to extend or shorten</span>
        {hl ? (
          <button type="button" className="filter-chip filter-chip-on" onClick={() => bookingUi.highlight(null)}>
            {fmtDay(hl.from)} → {fmtDay(addDays(hl.from, hl.nights))} <X aria-hidden="true" className="inline-icon" />
          </button>
        ) : null}
        {focus !== "all" ? (
          <button type="button" className="filter-chip filter-chip-on" onClick={onClearFocus}>
            Showing {focus === "free" ? "rooms free tonight" : focus === "inhouse" ? "rooms in house" : focus} <X aria-hidden="true" className="inline-icon" />
          </button>
        ) : null}
      </div>

      <div className="tc-wrap" ref={wrapRef} style={{ ["--dw" as string]: `${dw}px`, ["--room-col" as string]: `${ROOM_COL}px`, ["--row-h" as string]: `${ROW_H}px` }}>
        <div className="tc-grid" style={{ width: ROOM_COL + DAYS * dw }}>
          {/* Day header with what's still sellable each night */}
          <div className="tc-head">
            <div className="tc-corner">
              <span>Room</span>
              <small>{type || "All types"} free</small>
            </div>
            <div className="tc-days" ref={daysRef}>
              {days.map((d) => {
                const free = sellableOn(s, type || null, d);
                return (
                  <div key={d} className={cn("tc-day", d === today && "tc-today", isWeekendNight(d) && "tc-weekend", d < today && "tc-past")} style={{ width: dw }}>
                    <span>{d === today ? "Today" : fmtDay(d).split(" ")[0]}</span>
                    <strong>{Number(d.slice(8))}</strong>
                    <small className={cn(free <= 3 && "tc-low")}>{d < today ? "—" : `${free} free`}</small>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="tc-body">
            {/* overlays */}
            {todayIdx >= 0 && todayIdx < DAYS ? <div className="tc-now" style={{ left: ROOM_COL + todayIdx * dw, width: dw }} aria-hidden="true" /> : null}
            {hlBox && hlBox.right > hlBox.left ? <div className="tc-hl" style={{ left: ROOM_COL + hlBox.left, width: hlBox.right - hlBox.left }} aria-hidden="true" /> : null}

            {lanes.length ? (
              <div className="tc-group">
                <div className="tc-wing tc-wing-unplaced">
                  <strong>No room yet</strong>
                  <span>{unplaced.length} booking{unplaced.length > 1 ? "s" : ""} · drag onto a room to place</span>
                </div>
                {lanes.map((lane, i) => (
                  <div className="tc-row" key={`lane-${i}`}>
                    <div className="tc-room tc-room-unplaced"><span>{i === 0 ? "Unassigned" : ""}</span></div>
                    <div className="tc-cells" data-room="">
                      {lane.map(renderBar)}
                      {i === 0 ? ghostFor(null) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {wings.map((g) => {
              const closed = collapsed[g.floor];
              const freeTonight = g.rooms.filter((r) => roomConflicts(s, r.number, today, 1).free).length;
              return (
                <div className="tc-group" key={g.floor}>
                  <button type="button" className="tc-wing" aria-expanded={!closed} onClick={() => setCollapsed({ ...collapsed, [g.floor]: !closed })}>
                    {closed ? <ChevronRight aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                    <strong>{wingLabel(g.floor)}</strong>
                    <span>{g.rooms.length} rooms · {freeTonight} free tonight</span>
                  </button>
                  {closed
                    ? null
                    : g.rooms.map((room) => {
                        const st = displayStatus(room, s.settings);
                        return (
                          <div className="tc-row" key={room.number}>
                            <button type="button" className="tc-room" onClick={() => onOpenRoom(room.number)} aria-label={`Room ${room.number}, ${room.type}, open room details`}>
                              <strong><bdi>{room.number}</bdi>{room.queue ? <Zap aria-label="Guest waiting" className="fd-tile-queue" /> : null}</strong>
                              <span className="tc-room-type">{room.type === "Standard" ? "Std" : room.type === "Deluxe" ? "Dlx" : "Suite"}</span>
                              <StatusChip status={st} compact />
                            </button>
                            <div className="tc-cells" data-room={room.number} onPointerDown={(e) => onRowDown(e, room)}>
                              {room.block ? (
                                (() => {
                                  const box = barBox(today, 2);
                                  return box.width > 0 ? (
                                    <span className="tc-bar bar-blocked" style={{ left: box.left + 1, width: box.width - 2 }} title={`${room.block.type === "OOO" ? "Out of order" : "Out of service"} · ${room.block.reason}`}>
                                      <Wrench aria-hidden="true" />
                                      <span>{room.block.type === "OOO" ? "Out of order" : "Out of service"}</span>
                                    </span>
                                  ) : null;
                                })()
                              ) : null}
                              {(byRoom.get(room.number) ?? []).map(renderBar)}
                              {ghostFor(room.number)}
                            </div>
                          </div>
                        );
                      })}
                </div>
              );
            })}
            {shownRooms === 0 ? <p className="muted-line tc-empty">No rooms match. Clear the search or filters.</p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Stack bookings that have no room yet into as few lanes as possible. */
function packLanes(list: Reservation[]) {
  const lanes: Reservation[][] = [];
  for (const r of [...list].sort((a, b) => a.arrivalDate.localeCompare(b.arrivalDate))) {
    const lane = lanes.find((l) => l.every((x) => resEnd(x) <= r.arrivalDate || x.arrivalDate >= resEnd(r)));
    if (lane) lane.push(r);
    else lanes.push([r]);
  }
  return lanes;
}
