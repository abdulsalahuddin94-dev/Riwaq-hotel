import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BedDouble,
  CalendarDays,
  ChevronDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListView,
  Clock,
  Crown,
  LogIn,
  LogOut,
  Plus,
  Today,
  Wrench,
  X,
  Zap,
} from "./msym";
import { toast } from "sonner";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  addDays,
  daysBetween,
  DEMO_DATE,
  fmtDay,
  fmtQar,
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
  isReady,
  needsFollowUp,
  type HmsState,
  resEnd,
  roomConflicts,
  sellableOn,
  useHms,
} from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { barMeta, barState, BookingLayer, bookingUi, resTotal, useBookingUi } from "./booking-dialogs";
import { QueueGuestDialog } from "./desktop-dialogs";
import { DesktopShell, useDesktop } from "./desktop-shell";
import { ReceptionPanels } from "./desktop-pages";
import { StatusChip } from "./status";
import { BookingsList } from "./reservations-page";
import { CalendarGrid, dateToIso, fmtShort, fmtWeekday, isoToDate, SearchField, SelectField } from "./fields";
import { Card } from "@/components/ui/card";

export function FrontDeskPage() {
  return (
    <DesktopShell title="Front Desk" eyebrow="Book, change, follow up and check guests in and out">
      <FrontDeskContent />
      <BookingLayer />
    </DesktopShell>
  );
}

/** Show as many nights as fit (one to two weeks) so the calendar never scrolls sideways on a laptop. */
const MAX_DAYS = 14;
const MIN_DAYS = 7;
const MIN_DAY_W = 76;
const ROOM_COL = 220;
const ROW_H = 60;
type Focus = "all" | "arrivals" | "departures" | "inhouse" | "free";

/* ───────────────────────── Page ───────────────────────── */

function FrontDeskContent() {
  const s = useHms();
  const { openRoom } = useDesktop();
  const [focus, setFocus] = useState<Focus>("all");
  const [queueOpen, setQueueOpen] = useState(false);
  const today = DEMO_DATE;
  const navigate = useNavigate();
  const view = useSearch({ from: "/app/front-desk" }).view === "list" ? "list" : "calendar";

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

  const followUps = s.reservations.filter((r) => needsFollowUp(s, r)).length;
  const setView = (v: string) => void navigate({ to: "/app/front-desk", search: v === "list" ? { view: "list" } : {}, replace: true });

  return (
    <Tabs value={view} onValueChange={setView} className="fd-views">
      <div className="fd-head">
        <TabsList className="ds-tabs" aria-label="Front Desk view">
          <TabsTrigger value="calendar" className="ds-tab">
            <CalendarDays aria-hidden="true" /> Calendar
          </TabsTrigger>
          <TabsTrigger value="list" className="ds-tab">
            <ListView aria-hidden="true" /> List
            {followUps ? <b className="ds-tab-count" aria-label={`${followUps} to follow up`}>{followUps}</b> : null}
          </TabsTrigger>
        </TabsList>
        <div className="toolbar-actions fd-actions">
          <Button variant="hmsGhost" size="hmsMd" onClick={() => setQueueOpen(true)}><Zap aria-hidden="true" /> Guest waiting</Button>
          <Button variant="hmsSecondary" size="hmsMd" title="Check availability (A)" onClick={() => bookingUi.open({ kind: "availability" })}>
            <CalendarDays aria-hidden="true" /> Check availability
          </Button>
          <Button variant="hmsPrimary" size="hmsMd" title="New booking (N)" onClick={() => bookingUi.open({ kind: "new", prefill: {} })}>
            <Plus aria-hidden="true" /> New booking
          </Button>
        </div>
      </div>

      <TabsContent value="calendar" className="fd-view">
      <Card asChild padding="none"><div className="fd-kpis" role="radiogroup" aria-label="Focus the calendar">
        {tiles.map((t) => {
          const I = t.icon;
          return (
            <Button
              variant="hmsGhost"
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
            </Button>
          );
        })}
        <div className="fd-occ" aria-label={`Occupancy tonight ${occupancy}%`}>
          <span>Occupancy tonight</span>
          <strong>{occupancy}%</strong>
          <div className="fd-occ-bar"><i style={{ width: `${occupancy}%` }} /></div>
          <small>{soldTonight} of {s.rooms.length - blocked} rooms · {blocked} out of order</small>
        </div>
      </div></Card>

      <Calendar s={s} focus={focus} onClearFocus={() => setFocus("all")} onOpenRoom={openRoom} />
      </TabsContent>

      <TabsContent value="list" className="fd-view">
        <BookingsList
          onShowOnCalendar={(id) => {
            bookingUi.focus(id);
            setView("calendar");
          }}
        />
      </TabsContent>

      <ReceptionPanels />
      <QueueGuestDialog open={queueOpen} onOpenChange={setQueueOpen} />
    </Tabs>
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
}: {
  s: HmsState;
  focus: Focus;
  onClearFocus: () => void;
  onOpenRoom: (n: string) => void;
}) {
  const today = DEMO_DATE;
  const ui = useBookingUi();
  const [start, setStart] = useState(addDays(today, -1));
  const [wing, setWing] = useState<number | 0>(0);
  const [type, setType] = useState<RoomType | "">("");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [dw, setDw] = useState(64);
  const [nDays, setNDays] = useState(MAX_DAYS);
  const [hover, setHover] = useState<{ res: Reservation; x: number; y: number; below: boolean } | null>(null);
  const [hoverCell, setHoverCell] = useState<{ room: string; idx: number } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const daysRef = useRef<HTMLDivElement>(null);
  const days = useMemo(() => Array.from({ length: nDays }, (_, i) => addDays(start, i)), [start, nDays]);
  const step = Math.min(7, nDays - 1);

  // Keyboard: N new booking, A availability, T today, ← → move the window (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || t?.closest("input, select, textarea, [role=dialog]")) return;
      if (ui.dialog || ui.sheet) return;
      const k = e.key.toLowerCase();
      if (k === "n") bookingUi.open({ kind: "new", prefill: {} });
      else if (k === "a") bookingUi.open({ kind: "availability" });
      else if (k === "t") setStart(addDays(today, -1));
      else if (e.key === "ArrowRight") setStart((v) => addDays(v, step));
      else if (e.key === "ArrowLeft") setStart((v) => addDays(v, -step));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui.dialog, ui.sheet, step, today]);
  const end = addDays(start, nDays);

  // Fit the two weeks to the panel width.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const fit = () => {
      const avail = el.clientWidth - ROOM_COL - 2;
      const n = Math.max(MIN_DAYS, Math.min(MAX_DAYS, Math.floor(avail / MIN_DAY_W)));
      setNDays(n);
      setDw(Math.max(56, Math.floor(avail / n)));
    };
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
    setHover(null);
    setHoverCell(null);
    dragRef.current = d;
    setDrag(d);
    const move = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      let next: Drag;
      if (cur.kind === "select") {
        next = { ...cur, to: Math.max(0, Math.min(nDays - 1, dayAt(e.clientX))) };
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
    if (idx < 0 || idx >= nDays) return;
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
    const right = Math.min(nDays, b) * dw;
    return { left, width: Math.max(0, right - left), clipL: a < 0, clipR: b > nDays };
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

  /** Empty night under the pointer: shows it can be booked, which teaches drag-to-book without a help line. */
  const bookHint = (roomNo: string, idx: number) => {
    const d = addDays(start, idx);
    if (idx < 0 || idx >= nDays || d < today || !roomConflicts(s, roomNo, d, 1).free) return null;
    return (
      <div className="tc-hint" style={{ left: idx * dw + 3, width: dw - 6 }} aria-hidden="true">
        <Plus /> Book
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
    const narrow = box.width < 84;
    const room = r.roomId ? s.rooms.find((x) => x.number === r.roomId) : undefined;
    const waitingRoom = (st === "arriving" || st === "late") && room;
    const roomReady = waitingRoom ? isReady(s, room) : false;
    const label = `${r.guestName}, ${meta.label}${waitingRoom ? (roomReady ? ", room ready" : ", room being prepared") : ""}, ${fmtDay(r.arrivalDate)} to ${fmtDay(resEnd(r))}, ${r.nights} night${r.nights > 1 ? "s" : ""}${r.vip ? ", VIP" : ""}`;
    return (
      <button
        key={r.id}
        type="button"
        data-res={r.id}
        className={cn("tc-bar", `bar-${st}`, narrow && "tc-bar-narrow", box.clipL && "tc-clip-l", box.clipR && "tc-clip-r", dragging && "tc-bar-dragging", dim && "tc-bar-dim", ui.sheet === r.id && "tc-bar-on")}
        style={{ left: box.left + 1, width: box.width - 2 }}
        aria-label={label}
        onPointerDown={(e) => onBarDown(e, r)}
        onPointerEnter={(e) => {
          if (dragRef.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          setHoverCell(null);
          setHover({ res: r, x: Math.min(window.innerWidth - 300, Math.max(12, rect.left)), y: rect.top < 260 ? rect.bottom + 8 : rect.top - 8, below: rect.top < 260 });
        }}
        onPointerLeave={() => setHover((h) => (h?.res.id === r.id ? null : h))}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            bookingUi.openSheet(r.id);
          }
        }}
      >
        <I aria-hidden="true" />
        <span>{narrow ? initials(r.guestName) : r.guestName.replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.|Sheikh) /, "")}</span>
        {r.vip ? <Crown aria-hidden="true" className="tc-vip" /> : null}
        {waitingRoom ? (roomReady ? <CheckCircle2 aria-hidden="true" className="tc-ready" /> : <Clock aria-hidden="true" className="tc-wait" />) : null}
        {r.status !== "checked_out" ? <i className="tc-handle" aria-hidden="true" /> : null}
      </button>
    );
  };

  const hl = ui.highlight;
  const hlBox = hl ? { left: Math.max(0, daysBetween(start, hl.from)) * dw, right: Math.min(nDays, daysBetween(start, addDays(hl.from, hl.nights))) * dw } : null;
  const todayIdx = daysBetween(start, today);

  return (
    <section className="content-panel tc-panel">
      <div className="tc-toolbar">
        <DateNavigator
          start={start}
          nDays={nDays}
          step={step}
          today={today}
          onStart={setStart}
        />
      </div>

        <div className="tc-filters">
          <SearchField className="tc-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Guest, code or room" aria-label="Find a guest or room" />
          <SelectField
            className="tc-select-input"
            aria-label="Wing"
            value={String(wing)}
            onChange={(v) => setWing(Number(v))}
            options={[{ value: "0", label: "All wings" }, ...[1, 2, 3, 4, 5].map((f) => ({ value: String(f), label: wingShort(f) }))]}
          />
          <SelectField
            className="tc-select-input"
            aria-label="Room type"
            value={type || "all"}
            onChange={(v) => setType(v === "all" ? "" : (v as RoomType))}
            options={[{ value: "all", label: "All types" }, ...ROOM_TYPES.map((t) => ({ value: t, label: t }))]}
          />
          <span className="tc-room-count">{shownRooms} rooms · {nDays} nights</span>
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

      <Card asChild padding="none"><div className="tc-wrap" ref={wrapRef} style={{ ["--dw" as string]: `${dw}px`, ["--room-col" as string]: `${ROOM_COL}px`, ["--row-h" as string]: `${ROW_H}px` }}>
        <div className="tc-grid" style={{ width: ROOM_COL + nDays * dw }}>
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
                  <button
                    type="button"
                    key={d}
                    disabled={d < today}
                    className={cn("tc-day", d === today && "tc-today", isWeekendNight(d) && "tc-weekend", d < today && "tc-past")}
                    style={{ width: dw }}
                    title={d < today ? undefined : `Check availability from ${fmtDay(d)}`}
                    aria-label={`${fmtDay(d)}, ${d < today ? "past" : `${free} rooms free, check availability`}`}
                    onClick={() => bookingUi.open({ kind: "availability", from: d })}
                  >
                    <span>{d === today ? "Today" : fmtDay(d).split(" ")[0]}</span>
                    <strong>{Number(d.slice(8))}</strong>
                    <small className={cn(free <= 3 && "tc-low")}>{d < today ? "—" : `${free} free`}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="tc-body">
            {/* overlays */}
            {todayIdx >= 0 && todayIdx < nDays ? <div className="tc-now" style={{ left: ROOM_COL + todayIdx * dw, width: dw }} aria-hidden="true" /> : null}
            {hlBox && hlBox.right > hlBox.left ? <div className="tc-hl" style={{ left: ROOM_COL + hlBox.left, width: hlBox.right - hlBox.left }} aria-hidden="true" /> : null}

            {lanes.length ? (
              <Card asChild variant="inset" padding="none"><div className="tc-group">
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
              </div></Card>
            ) : null}

            {wings.map((g) => {
              const closed = collapsed[g.floor];
              const freeTonight = g.rooms.filter((r) => roomConflicts(s, r.number, today, 1).free).length;
              return (
                <Card asChild variant="inset" padding="none" key={g.floor}><div className="tc-group">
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
                              <span className="tc-room-type">{room.type}</span>
                              <StatusChip status={st} compact />
                            </button>
                            <div
                              className="tc-cells"
                              data-room={room.number}
                              onPointerDown={(e) => onRowDown(e, room)}
                              onPointerMove={(e) => {
                                if (dragRef.current || (e.target as HTMLElement).closest(".tc-bar")) return setHoverCell(null);
                                const idx = dayAt(e.clientX);
                                if (hoverCell?.room !== room.number || hoverCell.idx !== idx) setHoverCell({ room: room.number, idx });
                              }}
                              onPointerLeave={() => setHoverCell(null)}
                            >
                              {hoverCell?.room === room.number && !drag ? bookHint(room.number, hoverCell.idx) : null}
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
                </div></Card>
              );
            })}
            {shownRooms === 0 ? <p className="muted-line tc-empty">No rooms match. Clear the search or filters.</p> : null}
          </div>
        </div>
      </div></Card>
      {hover && !drag ? <HoverCard s={s} res={hover.res} x={hover.x} y={hover.y} below={hover.below} /> : null}
    </section>
  );
}

function HoverCard({ s, res, x, y, below }: { s: HmsState; res: Reservation; x: number; y: number; below: boolean }) {
  const st = barState(s, res);
  const meta = barMeta[st];
  const I = meta.icon;
  const room = res.roomId ? s.rooms.find((r) => r.number === res.roomId) : undefined;
  return (
    <div className={cn("tc-card", below && "tc-card-below")} style={{ left: x, top: y }} role="tooltip">
      <span className={cn("bar-state", `bar-${st}`)}><I aria-hidden="true" /> {meta.label}</span>
      <strong>
        {res.vip ? <Crown aria-label="VIP" className="arrival-vip" /> : null}
        {res.guestName}
      </strong>
      <span>{fmtDay(res.arrivalDate)} → {fmtDay(resEnd(res))} · {res.nights} night{res.nights > 1 ? "s" : ""} · {res.guests} guest{res.guests > 1 ? "s" : ""}</span>
      <span>{room ? `Room ${room.number} · ${room.type}` : `${res.roomType} · no room yet`} · {fmtQar(resTotal(res))}</span>
      {room && (st === "arriving" || st === "late") ? (
        <span className="tc-card-room">Room now <StatusChip status={displayStatus(room, s.settings)} compact /></span>
      ) : null}
      {res.notes ? <small>{res.notes}</small> : null}
      <small className="tc-card-tip">{res.status === "checked_out" ? "" : "Click to open · drag to move · drag the end to change nights"}</small>
    </div>
  );
}

/** "Ms. Emma Clark" → "EC": short bars still say whose stay it is (full details in the hover card). */
function initials(name: string) {
  return name
    .replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.|Sheikh) /, "")
    .split(" ")
    .filter((w) => w && w !== "Al")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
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

/* ---------- Date navigator ---------- */

/**
 * Toolbar date control: one segmented group (earlier · Today · later) and a range button that
 * opens the design-system calendar. The picked day becomes the window's second column, so the
 * night before stays in view for departures (same rule as the Today button).
 */
function DateNavigator({
  start,
  nDays,
  step,
  today,
  onStart,
}: {
  start: string;
  nDays: number;
  step: number;
  today: string;
  onStart: (iso: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const focus = addDays(start, 1);
  const last = addDays(start, nDays - 1);
  const [month, setMonth] = useState(() => isoToDate(focus));
  const atToday = focus === today;
  const todayInView = today >= start && today <= last;
  const go = (iso: string) => {
    onStart(addDays(iso, -1));
    setOpen(false);
  };

  // Gulf weekend: a Thursday arrival (Thu and Fri nights carry the weekend rate).
  const thu = addDays(today, (4 - isoToDate(today).getDay() + 7) % 7);
  const t = isoToDate(today);
  const presets: { label: string; iso: string; note?: string }[] = [];
  for (const p of [
    { label: "Today", iso: today },
    { label: "Tomorrow", iso: addDays(today, 1) },
    { label: "This weekend", iso: thu },
    { label: "In a week", iso: addDays(today, 7) },
    { label: "Next month", iso: dateToIso(new Date(t.getFullYear(), t.getMonth() + 1, 1)) },
  ]) {
    const same = presets.find((q) => q.iso === p.iso);
    if (same) same.note = p.label.toLowerCase();
    else presets.push(p);
  }
  const sameYear = start.slice(0, 4) === last.slice(0, 4);

  return (
    <div className="dn" role="group" aria-label="Dates on the calendar">
      <div className="dn-seg">
        <button type="button" className="dn-step" aria-label={`Back ${step} days`} title={`Back ${step} days (←)`} onClick={() => onStart(addDays(start, -step))}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dn-today"
          aria-current={atToday ? "date" : undefined}
          title="Back to today (T)"
          onClick={() => onStart(addDays(today, -1))}
        >
          Today
        </button>
        <button type="button" className="dn-step" aria-label={`Forward ${step} days`} title={`Forward ${step} days (→)`} onClick={() => onStart(addDays(start, step))}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>

      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) setMonth(isoToDate(focus));
        }}
      >
        <PopoverTrigger asChild>
          <button type="button" className="dn-range" aria-label={`Showing ${fmtDay(start)} to ${fmtDay(last)}. Pick a date`}>
            <CalendarDays aria-hidden="true" className="dn-cal-icon" />
            <span className="dn-range-text">
              {fmtShort(start, !sameYear)} – {fmtShort(last, true)}
            </span>
            <span className="dn-nights">{nDays} days</span>
            <ChevronDown aria-hidden="true" className="dn-caret" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" sideOffset={8} className="dn-pop" data-platform="desktop">
          <div className="dn-presets" role="list" aria-label="Jump to">
            <span className="dn-eyebrow">Jump to</span>
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                role="listitem"
                className="dn-preset"
                aria-current={p.iso === focus ? "true" : undefined}
                onClick={() => go(p.iso)}
              >
                <span>{p.label}</span>
                <small>{fmtWeekday(p.iso)}{p.note ? ` · ${p.note}` : ""}</small>
              </button>
            ))}
          </div>
          <div className="dn-picker">
            <CalendarGrid
              mode="range"
              month={month}
              onMonthChange={setMonth}
              selected={{ from: isoToDate(start), to: isoToDate(last) }}
              onSelect={(_, day) => go(dateToIso(day))}
              today={isoToDate(today)}
            />
            <div className="dn-foot">
              <span className="dn-key"><i className="dn-key-view" aria-hidden="true" /> On screen</span>
              <span className="dn-key"><i className="dn-key-wknd" aria-hidden="true" /> Thu–Fri weekend rate</span>
              {!todayInView ? (
                <button type="button" className="dn-foot-today" onClick={() => go(today)}>
                  <Today aria-hidden="true" /> Back to today
                </button>
              ) : null}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
