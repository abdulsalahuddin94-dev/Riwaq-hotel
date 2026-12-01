/*
  Live Board → Map view: the resort in 3D, framed portrait, north up.
  - Opens on a slightly tilted overview of the whole resort with one marker per wing. While the 3D model downloads,
    a poster of that exact first frame stands in (public/maps/resort-overview.webp), so nothing jumps when it arrives.
  - Picking a wing flies the camera to it at an angle and labels its rooms.
  - Picking a room flies to just in front of it, then opens the room drawer (no blur, so the room stays visible).
  Everything the map leaves out (work left per wing, rooms that need work, attendants, SOS) is in the side panel.
  Status is always icon + words, never colour alone.
*/
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowBack, CheckCircle2, ClipboardList, Minus, Plus, Progress, Sos, TouchApp } from "./msym";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "./status";
import { liveLine, type LiveLine } from "@/lib/smart-engine";
import { statusMeta, wingLabel, type Room, type RoomStatus, type Staff } from "@/lib/demo-data";
import { displayStatus, type HmsState } from "@/lib/hms-store";
import type { ResortMapEngine } from "@/lib/resort-map/engine";
import { MAP_POSTER, mapLayout } from "@/lib/resort-map/layout";
import { cn } from "@/lib/utils";

/** work still to do in a wing */
const TODO: RoomStatus[] = ["DIRTY", "CLEANING", "AWAITING_INSPECTION", "BLOCKED_OOO", "BLOCKED_OOS"];
const ORDER: RoomStatus[] = ["BLOCKED_OOO", "BLOCKED_OOS", "DIRTY", "CLEANING", "AWAITING_INSPECTION", "DND", "OCCUPIED", "READY"];

type Marker = { staff: Staff; line: LiveLine };

let preload: Promise<ResortMapEngine> | null = null;
let engineObj: ResortMapEngine | null = null; // set as soon as the download starts, for its progress
/** download and prepare the 3D model once per page load; switching views keeps it */
function loadEngine() {
  if (!preload) preload = import("@/lib/resort-map/engine").then(async ({ getResortMap }) => {
    const e = getResortMap();
    engineObj = e;
    await e.ready;
    e.warm();
    return e;
  });
  return preload;
}

export function ResortMapView({
  s,
  onOpen,
  isMatch,
  openRoom,
}: {
  s: HmsState;
  /** open the room drawer; called once the camera has arrived in front of the room */
  onOpen: (number: string) => void;
  isMatch: (room: Room) => boolean;
  /** room whose drawer is open, so it stays lit */
  openRoom?: string | null;
}) {
  const [wing, setWing] = useState<number | null>(null); // null = whole resort
  const [hover, setHover] = useState<number | null>(null);
  const [goRoom, setGoRoom] = useState<{ num: string; seq: number } | null>(null); // fly to this room, then open it
  const stOf = useCallback((r: Room) => displayStatus(r, s.settings), [s.settings]);

  const byWing = useMemo(() => {
    const m = new Map<number, Room[]>();
    for (const r of s.rooms) m.set(r.floor, [...(m.get(r.floor) ?? []), r]);
    return m;
  }, [s.rooms]);
  // where each attendant's wristband puts them now (simulated from the shift)
  const markers: Marker[] = useMemo(
    () =>
      s.staff
        .filter((p) => p.active !== false && p.role === "ATTENDANT" && s.bands?.[p.id])
        .map((p) => ({ staff: p, line: liveLine(s, p.id) })),
    [s],
  );
  const staffAt = useMemo(() => {
    const m = new Map<string, Marker>();
    for (const mk of markers) if (mk.line.room && mk.line.kind !== "idle") m.set(mk.line.room, mk);
    return m;
  }, [markers]);
  const sosWings = new Set(
    markers
      .filter((m) => m.line.kind === "sos" && m.line.room)
      .map((m) => s.rooms.find((r) => r.number === m.line.room)?.floor)
      .filter((f): f is number => f !== undefined),
  );

  const pickWing = (n: number | null) => { setGoRoom(null); setWing(n); };
  const pickRoom = (num: string) => {
    const room = s.rooms.find((r) => r.number === num);
    if (!room) return;
    setWing(room.floor);
    setGoRoom({ num, seq: Date.now() });
  };

  return (
    <div className="resort-map" onKeyDown={(e) => { if (e.key === "Escape" && wing !== null) { e.stopPropagation(); pickWing(null); } }}>
      <Card variant="inset" padding="none" tone="media" className="resort-map-stage">
        <Resort3D
          wing={wing}
          goRoom={goRoom}
          byWing={byWing}
          stOf={stOf}
          isMatch={isMatch}
          staffAt={staffAt}
          sosWings={sosWings}
          hover={hover}
          setHover={setHover}
          onWing={pickWing}
          onOpen={onOpen}
          openRoom={openRoom ?? null}
        />
      </Card>

      <SidePanel
        s={s}
        wing={wing}
        byWing={byWing}
        stOf={stOf}
        isMatch={isMatch}
        markers={markers}
        hover={hover}
        setHover={setHover}
        onWing={pickWing}
        onOpen={pickRoom}
        onBack={() => pickWing(null)}
      />
    </div>
  );
}

/* ───────────────────────── the 3D map ───────────────────────── */

function Resort3D({
  wing, goRoom, byWing, stOf, isMatch, staffAt, sosWings, hover, setHover, onWing, onOpen, openRoom,
}: {
  wing: number | null;
  goRoom: { num: string; seq: number } | null;
  byWing: Map<number, Room[]>;
  stOf: (r: Room) => RoomStatus;
  isMatch: (r: Room) => boolean;
  staffAt: Map<string, Marker>;
  sosWings: Set<number>;
  hover: number | null;
  setHover: (n: number | null) => void;
  onWing: (n: number | null) => void;
  onOpen: (num: string) => void;
  openRoom: string | null;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ResortMapEngine | null>(null);
  const roomEls = useRef(new Map<string, HTMLElement>());
  const pinEls = useRef(new Map<number, HTMLElement>());
  const [ready, setReady] = useState(false); // live 3D is drawing (poster faded out)
  const [failed, setFailed] = useState(false);
  const [pct, setPct] = useState(0);
  const [atRoom, setAtRoom] = useState<string | null>(null);
  const atRoomRef = useRef(atRoom);
  atRoomRef.current = atRoom;
  const [moving, setMoving] = useState(false);
  const cbs = useRef({ onOpen, onWing });
  cbs.current = { onOpen, onWing };
  const wingRef = useRef(wing);
  wingRef.current = wing;
  const lastRoom = useRef<{ num: string; seq: number } | null>(null);

  /** fly to the front of the room, then open its drawer */
  const go = useCallback((num: string) => {
    const e = engineRef.current;
    if (!e) { cbs.current.onOpen(num); return; }
    setAtRoom(num);
    e.focusRoom(num, () => cbs.current.onOpen(num));
  }, []);

  useEffect(() => {
    let alive = true;
    const iv = setInterval(() => setPct(engineObj?.loaded ?? 0), 250);
    loadEngine().then((e) => {
      if (!alive || !host.current) return;
      engineRef.current = e;
      e.paused = false;
      e.mount(host.current, {
        onRoom: (num) => go(num),
        // a click on the model itself picks a wing; keep the page in step
        onWing: (no) => { if (no !== wingRef.current) cbs.current.onWing(no); },
        onFrame: () => place(e),
      });
      e.fitHome(mapLayout.home);
      // let the first live frame land under the poster, then fade the poster
      requestAnimationFrame(() => requestAnimationFrame(() => { if (alive) setReady(true); }));
    }).catch(() => { if (alive) setFailed(true); }).finally(() => clearInterval(iv));
    return () => { alive = false; clearInterval(iv); engineRef.current?.unmount(); };
  }, [go]);

  // wing picked (or back to the whole resort); a picked room flies straight to that room instead
  useEffect(() => {
    const e = engineRef.current;
    if (!ready || !e) return;
    const room = goRoom && goRoom !== lastRoom.current ? goRoom : null;
    if (room) { lastRoom.current = room; go(room.num); return; }
    // already there (e.g. the click came from the model itself): don't restart the flight
    if (e.focusedWing() === wing && !atRoomRef.current) return;
    setAtRoom(null);
    e.focusWing(wing, true);
  }, [wing, goRoom, ready, go]);
  useEffect(() => { if (ready) engineRef.current?.setSelectedRoom(openRoom); }, [openRoom, ready]);
  useEffect(() => { if (ready) engineRef.current?.setHoverWing(wing === null ? hover : null); }, [hover, wing, ready]);

  function place(e: ResortMapEngine) {
    const mv = e.isMoving();
    setMoving((m) => (m === mv ? m : mv));
    const items: Item[] = [];
    for (const [no, el] of pinEls.current) {
      const at = e.wingSpots(no)[0];
      items.push({ el, p: at && !mv ? e.project(at) : null, main: true });
    }
    for (const [num, el] of roomEls.current) {
      const at = e.roomAnchor(num);
      items.push({ el, p: at && !mv ? e.project(at) : null, main: true });
    }
    layout(items, stage.current);
  }

  const rooms = wing !== null ? byWing.get(wing) ?? [] : [];
  return (
    <div className={cn("rm3d", ready && "rm3d-on")} ref={stage}>
      <img className="rm-poster" src={MAP_POSTER} alt="" draggable={false} decoding="async" fetchPriority="high" />
      <div className="rm3d-canvas" ref={host} />
      <div className="rm3d-labels">
        {/* whole resort: one marker per wing. Before the model arrives they sit where the poster shows each wing. */}
        {wing === null && mapLayout.wings.map((w) => {
          const list = byWing.get(w.no) ?? [];
          const todo = list.filter((r) => TODO.includes(stOf(r))).length;
          const sos = sosWings.has(w.no);
          return (
            <button
              key={w.no}
              type="button"
              className={cn("rm-pin", !ready && "rm-pin-static", hover === w.no && "rm-pin-on", sos && "rm-pin-sos")}
              style={ready ? undefined : { left: `${w.pin[0] * 100}%`, top: `${w.pin[1] * 100}%` }}
              ref={(el) => { if (el) pinEls.current.set(w.no, el); else pinEls.current.delete(w.no); }}
              onClick={() => onWing(w.no)}
              onMouseEnter={() => setHover(w.no)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(w.no)}
              onBlur={() => setHover(null)}
              aria-label={`${wingLabel(w.no)}: ${sos ? "SOS, " : ""}${todo ? `${todo} rooms to do` : "all ready"}. Show this wing`}
            >
              <b>{wingLabel(w.no).replace(" Wing", "")}</b>
              {sos ? <span className="rm-pin-tag rm-tag-sos"><Sos aria-hidden="true" />SOS</span> : null}
              {todo ? <span className="rm-pin-tag rm-tag-todo"><ClipboardList aria-hidden="true" />{todo} to do</span>
                : <span className="rm-pin-tag rm-tag-ready"><CheckCircle2 aria-hidden="true" />Ready</span>}
            </button>
          );
        })}
        {/* one wing: a chip per room (status icon + number, attendant initials) */}
        {ready && rooms.map((r) => {
          const st = stOf(r), meta = statusMeta[st], Icon = meta.icon;
          const who = staffAt.get(r.number);
          return (
            <button
              key={r.number}
              type="button"
              className={cn("rm-chip", meta.className, (openRoom === r.number || atRoom === r.number) && "rm-chip-open", !isMatch(r) && "rm-dim", who?.line.kind === "sos" && "rm-chip-sos")}
              ref={(el) => { if (el) roomEls.current.set(r.number, el); else roomEls.current.delete(r.number); }}
              onClick={() => go(r.number)}
              onMouseEnter={() => engineRef.current?.setHoverRoom(r.number)}
              onMouseLeave={() => engineRef.current?.setHoverRoom(null)}
              title={`Room ${r.number} · ${meta.label}${who ? ` · ${who.staff.name}` : ""}`}
              aria-label={`Room ${r.number}, ${meta.label}${who ? `, ${who.line.text}` : ""}. Open room details`}
            >
              <Icon aria-hidden="true" /><bdi>{r.number}</bdi>
              {who ? <span className="rm-initials">{who.staff.initials}</span> : null}
            </button>
          );
        })}
      </div>

      {wing !== null ? (
        <div className="rm-bar">
          <Button variant="hmsSecondary" size="hmsSm" onClick={() => onWing(null)}><ArrowBack aria-hidden="true" /> All wings</Button>
          {atRoom ? (
            <Button variant="hmsSecondary" size="hmsSm" onClick={() => { setAtRoom(null); engineRef.current?.focusWing(wing, true); }}>
              {wingLabel(wing)}
            </Button>
          ) : null}
          <span className="rm-bar-title">{atRoom ? `Room ${atRoom}` : wingLabel(wing)}</span>
        </div>
      ) : null}

      {!ready ? (
        <p className="rm-loading" role="status">
          {failed ? "3D could not open on this device. The side panel still shows everything."
            : <><Progress className="rm-spin" aria-hidden="true" /> Loading 3D{pct > 0 && pct < 1 ? ` · ${Math.round(pct * 100)}%` : ""}</>}
        </p>
      ) : (
        <p className={cn("rm-hint", moving && "rm-hint-quiet")}>
          <TouchApp aria-hidden="true" />
          {wing === null ? "Pick a wing · drag to turn" : "Pick a room for its details · drag to turn · Esc for all wings"}
        </p>
      )}
      {ready ? (
        <div className="rm-zoom" role="group" aria-label="Zoom">
          <Button variant="hmsSecondary" size="hmsIcon" aria-label="Zoom in" onClick={() => engineRef.current?.zoomBy(0.7)}><Plus aria-hidden="true" /></Button>
          <Button variant="hmsSecondary" size="hmsIcon" aria-label="Zoom out" onClick={() => engineRef.current?.zoomBy(1 / 0.7)}><Minus aria-hidden="true" /></Button>
        </div>
      ) : null}
    </div>
  );
}

/* ───────────────────────── side panel: what the map leaves out ───────────────────────── */

function SidePanel({
  wing, byWing, stOf, isMatch, markers, hover, setHover, onWing, onOpen, onBack,
}: {
  s: HmsState;
  wing: number | null;
  byWing: Map<number, Room[]>;
  stOf: (r: Room) => RoomStatus;
  isMatch: (r: Room) => boolean;
  markers: Marker[];
  hover: number | null;
  setHover: (n: number | null) => void;
  onWing: (n: number) => void;
  onOpen: (num: string) => void;
  onBack: () => void;
}) {
  const counts = (rooms: Room[]) => {
    const c = new Map<RoomStatus, number>();
    for (const r of rooms) c.set(stOf(r), (c.get(stOf(r)) ?? 0) + 1);
    return ORDER.filter((k) => c.get(k)).map((k) => [k, c.get(k)!] as const);
  };
  const sos = markers.filter((m) => m.line.kind === "sos");
  const all = [...byWing.values()].flat();

  if (wing !== null) {
    const rooms = byWing.get(wing) ?? [];
    const work = rooms.filter((r) => TODO.includes(stOf(r))).sort((a, b) => ORDER.indexOf(stOf(a)) - ORDER.indexOf(stOf(b)));
    const here = markers.filter((m) => m.line.room?.startsWith(String(wing)));
    return (
      <Card variant="inset" className="rm-side" aria-label={`${wingLabel(wing)} details`}>
        <header className="rm-side-head">
          <h3>{wingLabel(wing)}</h3>
          <p>{mapLayout.wings.find((w) => w.no === wing)?.description} · {rooms.length} rooms</p>
        </header>
        <ul className="rm-counts">{counts(rooms).map(([k, n]) => <li key={k}><StatusChip status={k} compact /><b>{n}</b></li>)}</ul>
        <SideSection title={work.length ? `Needs work · ${work.length}` : "Needs work"}>
          {work.length ? work.map((r) => {
            const who = markers.find((m) => m.staff.id === r.attendant);
            return (
              <li key={r.number}>
                <button type="button" className={cn("rm-row", !isMatch(r) && "rm-dim")} onClick={() => onOpen(r.number)}>
                  <bdi className="rm-row-num">{r.number}</bdi>
                  <StatusChip status={stOf(r)} compact />
                  <small>{who?.staff.name ?? "Unassigned"}</small>
                </button>
              </li>
            );
          }) : <li className="rm-empty"><CheckCircle2 aria-hidden="true" /> Every room is ready or occupied</li>}
        </SideSection>
        <StaffList title="Attendants here" list={here} onOpen={onOpen} />
        <Button variant="hmsGhost" size="hmsSm" onClick={onBack}><ArrowBack aria-hidden="true" /> All wings</Button>
      </Card>
    );
  }

  return (
    <Card variant="inset" className="rm-side" aria-label="Resort details">
      <header className="rm-side-head">
        <h3>Marsa Dhahab</h3>
        <p>{mapLayout.wings.length} wings · {all.length} rooms · {all.filter((r) => TODO.includes(stOf(r))).length} to do</p>
      </header>
      {sos.length ? (
        <SideSection title="SOS">
          {sos.map((m) => (
            <li key={m.staff.id}>
              <button type="button" className="rm-row rm-row-sos" onClick={() => m.line.room && onOpen(m.line.room)}>
                <Sos aria-hidden="true" /><b>{m.staff.name}</b><small>{m.line.text}</small>
              </button>
            </li>
          ))}
        </SideSection>
      ) : null}
      <SideSection title="Wings">
        {mapLayout.wings.map((w) => {
          const rooms = byWing.get(w.no) ?? [];
          const c = counts(rooms).filter(([k]) => TODO.includes(k));
          return (
            <li key={w.no}>
              <button
                type="button"
                className={cn("rm-row rm-row-wing", hover === w.no && "rm-row-on")}
                onClick={() => onWing(w.no)}
                onMouseEnter={() => setHover(w.no)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(w.no)}
                onBlur={() => setHover(null)}
              >
                <span className="rm-row-title"><b>{wingLabel(w.no)}</b><small>{rooms[0]?.number}–{rooms[rooms.length - 1]?.number}</small></span>
                <span className="rm-row-chips">
                  {c.length ? c.map(([k, n]) => <span key={k}><StatusChip status={k} compact /><b>{n}</b></span>)
                    : <span><StatusChip status="READY" compact /></span>}
                </span>
              </button>
            </li>
          );
        })}
      </SideSection>
      <StaffList title="Attendants on shift" list={markers} onOpen={onOpen} />
    </Card>
  );
}

function SideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rm-sec">
      <h4>{title}</h4>
      <ul>{children}</ul>
    </section>
  );
}

function StaffList({ title, list, onOpen }: { title: string; list: Marker[]; onOpen: (n: string) => void }) {
  if (!list.length) return null;
  return (
    <SideSection title={`${title} · ${list.length}`}>
      {list.map(({ staff, line }) => (
        <li key={staff.id}>
          <button type="button" className={cn("rm-row", line.kind === "sos" && "rm-row-sos")} onClick={() => line.room && onOpen(line.room)} disabled={!line.room}>
            <span className="rm-initials">{staff.initials}</span>
            <b>{staff.name.split(" ")[0]}</b>
            <small>{line.text}</small>
          </button>
        </li>
      ))}
    </SideSection>
  );
}

/* ───────────────────────── label layout for the 3D view ───────────────────────── */

/** candidate label offsets, in label widths / heights from the anchor, nearest first */
const OFFSETS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const dx of [0, -0.5, 0.5, -1, 1, -1.5, 1.5]) for (const dy of [0, -1, 1, -2, 2]) out.push([dx, dy]);
  return out.sort((a, b) => Math.hypot(a[0] * 2, a[1]) - Math.hypot(b[0] * 2, b[1]));
})();
type Item = { el: HTMLElement; p: [number, number] | null; main: boolean };
/** Pin each label above its point, keep it inside the map, and move labels to the nearest free spot so none
 *  sit on top of another. All reads happen before any write, so the browser lays out once per frame. */
function layout(items: Item[], host: HTMLElement | null) {
  if (!host) return;
  const W = host.clientWidth, H = host.clientHeight;
  const boxes = items.map((it) => ({ it, w: it.el.offsetWidth, h: it.el.offsetHeight, x: 0, y: 0 }));
  const shown = boxes.filter((b) => b.it.p && b.it.p[1] > 0 && b.it.p[1] < H && b.it.p[0] > 0 && b.it.p[0] < W);
  shown.sort((a, b) => b.it.p![1] - a.it.p![1]);
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const hits = (r: { x0: number; x1: number; y0: number; y1: number }) => placed.some((q) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0);
  for (const b of shown) {
    const half = b.w / 2 + 8;
    const ax = Math.min(W - half, Math.max(half, b.it.p![0])), ay = b.it.p![1];
    let best: { x: number; y: number } | null = null;
    for (const [dx, dy] of OFFSETS) {
      const x = Math.min(W - half, Math.max(half, ax + dx * (b.w + 4))), y = ay + dy * (b.h + 4);
      if (y - b.h < 0 || y > H) continue;
      if (!hits({ x0: x - b.w / 2 - 2, x1: x + b.w / 2 + 2, y0: y - b.h - 2, y1: y + 2 })) { best = { x, y }; break; }
    }
    b.x = best?.x ?? ax; b.y = best?.y ?? ay;
    placed.push({ x0: b.x - b.w / 2 - 2, x1: b.x + b.w / 2 + 2, y0: b.y - b.h - 2, y1: b.y + 2 });
  }
  for (const b of boxes) {
    const on = shown.includes(b) && b.y - b.h > -4;
    b.it.el.style.visibility = on ? "visible" : "hidden";
    if (on) b.it.el.style.transform = `translate(${b.x}px, ${b.y}px) translate(-50%, -100%)`;
  }
}
