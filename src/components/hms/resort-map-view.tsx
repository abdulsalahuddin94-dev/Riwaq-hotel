/*
  Live Board → Map view. The 3D resort fills the whole Map card; the controls float over it as light glass, so the
  model always takes most of the screen:
  - Top: one glass button per wing (work left, SOS). Picking one flies the camera to the wing and opens the wing drawer.
  - Right: the glass wing drawer lists every room of the wing. While it is open the picture shifts left by half its
    width, so the wing stays in the visible part. Hovering a row lights that room on the model; clicking it flies the
    camera to the front of the room, then opens the usual room drawer (no blur, so the room stays visible).
  The rest of the resort is never faded or hidden when a wing is picked.
  While the model downloads, a poster of its exact first frame (public/maps/resort-overview.webp) stands in.
  Status is always icon + words, never colour alone.
*/
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ClipboardList, Minus, Plus, Progress, Sos, TouchApp, X } from "./msym";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "./status";
import { liveLine, type LiveLine } from "@/lib/smart-engine";
import { statusMeta, wingLabel, type Room, type RoomStatus, type Staff } from "@/lib/demo-data";
import { displayStatus, type HmsState } from "@/lib/hms-store";
import type { ResortMapEngine } from "@/lib/resort-map/engine";
import { MAP_POSTER, mapLayout } from "@/lib/resort-map/layout";
import { cn } from "@/lib/utils";
import { Navigation, LockKeyhole, Users, Footprints, Pause, Sparkles } from "lucide-react";
import { trackingPoint } from "@/lib/resort-map/tracking";
import { StaffAvatar } from "./illustrations";

/** work still to do in a wing */
const TODO: RoomStatus[] = ["DIRTY", "CLEANING", "AWAITING_INSPECTION", "BLOCKED_OOO", "BLOCKED_OOS"];
const ORDER: RoomStatus[] = ["BLOCKED_OOO", "BLOCKED_OOS", "DIRTY", "CLEANING", "AWAITING_INSPECTION", "DND", "OCCUPIED", "READY"];

type Marker = { staff: Staff; line: LiveLine; fromRoom: string | undefined };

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
  const [tracking, setTracking] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<string | null>(null);
  const [hoverWing, setHoverWing] = useState<number | null>(null);
  const [hoverRoom, setHoverRoom] = useState<string | null>(null);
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
        .map((p) => ({ staff: p, line: liveLine(s, p.id), fromRoom: s.bands[p.id]?.lastTap?.room })),
    [s],
  );
  const staffAt = useMemo(() => {
    const m = new Map<string, Marker>();
    for (const mk of markers) if (mk.line.room && mk.line.kind !== "idle") m.set(mk.line.room, mk);
    return m;
  }, [markers]);
  const floorOf = (num: string | undefined) => s.rooms.find((r) => r.number === num)?.floor;
  const sosWings = new Set(markers.filter((m) => m.line.kind === "sos").map((m) => floorOf(m.line.room)).filter((f): f is number => f !== undefined));

  const pickWing = (n: number | null) => { if (tracking) return; setGoRoom(null); setHoverRoom(null); setWing(n); };
  const toggleTracking = () => {
    setWing(null); setGoRoom(null); setHoverRoom(null); setHoverWing(null);
    setTracking((active) => !active);
  };
  const pickRoom = (num: string) => {
    const f = floorOf(num);
    if (f === undefined) return;
    setWing(f);
    setGoRoom({ num, seq: Date.now() });
  };

  return (
    <div className="resort-map" onKeyDown={(e) => { if (e.key === "Escape") { if (tracking) { e.stopPropagation(); toggleTracking(); } else if (wing !== null) { e.stopPropagation(); pickWing(null); } } }}>
      <Card variant="inset" padding="none" tone="media" className={cn("resort-map-stage", wing !== null && "resort-map-open")}>
        <Resort3D
          wing={wing}
          goRoom={goRoom}
          hoverWing={hoverWing}
          hoverRoom={hoverRoom}
          byWing={byWing}
          stOf={stOf}
          isMatch={isMatch}
          staffAt={staffAt}
          onWing={pickWing}
          onOpen={onOpen}
          openRoom={openRoom ?? null}
          tracking={tracking}
          markers={markers}
          selectedStaff={selectedStaff}
          onSelectStaff={setSelectedStaff}
        />
        <div className="rm-wingbar" role="radiogroup" aria-label="Wings on the map">
          <button type="button" disabled={tracking} role="radio" aria-checked={wing === null} className={cn("rm-wingbtn", wing === null && "rm-wingbtn-on")} onClick={() => pickWing(null)}>
            <span className="rm-wingbtn-name">All wings</span>
            <span className="rm-wingbtn-meta">{s.rooms.filter((r) => TODO.includes(stOf(r))).length} to do</span>
          </button>
          {mapLayout.wings.map((w) => {
            const todo = (byWing.get(w.no) ?? []).filter((r) => TODO.includes(stOf(r))).length;
            const sos = sosWings.has(w.no);
            return (
              <button
                key={w.no}
                type="button"
                disabled={tracking}
                role="radio"
                aria-checked={wing === w.no}
                className={cn("rm-wingbtn", wing === w.no && "rm-wingbtn-on", sos && "rm-wingbtn-sos")}
                onClick={() => pickWing(w.no)}
                onMouseEnter={() => setHoverWing(w.no)}
                onMouseLeave={() => setHoverWing(null)}
                onFocus={() => setHoverWing(w.no)}
                onBlur={() => setHoverWing(null)}
              >
                <span className="rm-wingbtn-name">{wingLabel(w.no)}</span>
                {sos ? <span className="rm-pin-tag rm-tag-sos"><Sos aria-hidden="true" />SOS</span> : null}
                {todo ? <span className="rm-pin-tag rm-tag-todo"><ClipboardList aria-hidden="true" />{todo} to do</span>
                  : <span className="rm-pin-tag rm-tag-ready"><CheckCircle2 aria-hidden="true" />Ready</span>}
              </button>
            );
          })}
        </div>
        <div className="rm-track-toolbar">
          <Button variant={tracking ? "hmsPrimary" : "hmsSecondary"} aria-pressed={tracking} onClick={toggleTracking}>
            {tracking ? <LockKeyhole aria-hidden="true" /> : <Navigation aria-hidden="true" />}
            {tracking ? "Exit housekeeper view" : "Track housekeepers"}
          </Button>
          {tracking ? <span className="rm-track-note"><LockKeyhole aria-hidden="true" />Top-down · Locked · Simulated</span> : null}
        </div>
        {tracking ? (
          <Card variant="inset" tone="glass" className="rm-tracking-panel" aria-label="Housekeeper status">
            <header className="rm-drawer-head"><div><h3>Housekeepers</h3><p>Simulated wristband positions</p></div><Users aria-hidden="true" /></header>
            <ul className="rm-tracking-list">
              {markers.map(({ staff, line }) => {
                const Icon = line.kind === "walking" ? Footprints : line.kind === "paused" ? Pause : line.kind === "sos" ? Sos : line.kind === "cleaning" ? Sparkles : CheckCircle2;
                return <li key={staff.id}><Button variant="hmsGhost" className={cn("rm-tracking-person", selectedStaff === staff.id && "rm-tracking-person-on")} aria-pressed={selectedStaff === staff.id} onClick={() => setSelectedStaff(selectedStaff === staff.id ? null : staff.id)}><StaffAvatar staff={staff} /><span><strong>{staff.name}</strong><small><Icon aria-hidden="true" />{line.text}</small></span></Button></li>;
              })}
            </ul>
            {!markers.length ? <p className="rm-empty">No housekeepers with an active wristband.</p> : null}
          </Card>
        ) : null}
        {wing !== null ? (
          <WingDrawer
            wing={wing}
            rooms={byWing.get(wing) ?? []}
            staff={s.staff}
            stOf={stOf}
            isMatch={isMatch}
            markers={markers}
            staffAt={staffAt}
            active={openRoom ?? goRoom?.num ?? null}
            setHoverRoom={setHoverRoom}
            onRoom={pickRoom}
            onClose={() => pickWing(null)}
          />
        ) : null}
      </Card>
    </div>
  );
}

/* ───────────────────────── the 3D map ───────────────────────── */

function Resort3D({
  wing, goRoom, hoverWing, hoverRoom, byWing, stOf, isMatch, staffAt, onWing, onOpen, openRoom, tracking, markers, selectedStaff, onSelectStaff,
}: {
  wing: number | null;
  goRoom: { num: string; seq: number } | null;
  hoverWing: number | null;
  hoverRoom: string | null;
  byWing: Map<number, Room[]>;
  stOf: (r: Room) => RoomStatus;
  isMatch: (r: Room) => boolean;
  staffAt: Map<string, Marker>;
  onWing: (n: number | null) => void;
  onOpen: (num: string) => void;
  openRoom: string | null;
  tracking: boolean;
  markers: Marker[];
  selectedStaff: string | null;
  onSelectStaff: (id: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ResortMapEngine | null>(null);
  const roomEls = useRef(new Map<string, HTMLElement>());
  const staffEls = useRef(new Map<string, HTMLElement>());
  const routes = useRef(new Map<string, { key: string; since: number }>());
  const trackingRef = useRef({ tracking, markers });
  trackingRef.current = { tracking, markers };
  const [ready, setReady] = useState(false); // live 3D is drawing (poster faded out)
  const [failed, setFailed] = useState(false);
  const [pct, setPct] = useState(0);
  const [atRoom, setAtRoom] = useState<string | null>(null);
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

  // wing picked (or back to the whole resort); a picked room flies straight to that room instead.
  // The glass wing drawer covers the right of the map: tell the engine first, so it shifts the picture left and
  // frames the wing in the part that is still visible.
  useEffect(() => {
    const e = engineRef.current;
    if (!ready || !e) return;
    const room = goRoom && goRoom !== lastRoom.current ? goRoom : null;
    let r1 = 0, r2 = 0;
    r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => {
      const drawer = stage.current?.parentElement?.querySelector<HTMLElement>(".rm-drawer");
      e.setInset(wing !== null && drawer ? drawer.offsetWidth + 16 : 0);
      if (room) { lastRoom.current = room; go(room.num); return; }
      setAtRoom(null);
      e.focusWing(wing, true);
    }); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [wing, goRoom, ready, go]);
  useEffect(() => { if (ready) engineRef.current?.setSelectedRoom(openRoom); }, [openRoom, ready]);
  useEffect(() => { if (ready) engineRef.current?.setHoverWing(wing === null ? hoverWing : null); }, [hoverWing, wing, ready]);
  useEffect(() => { if (ready) engineRef.current?.setHoverRoom(hoverRoom); }, [hoverRoom, ready]);
  useEffect(() => {
    if (ready) engineRef.current?.setTrackingMode(tracking);
    if (!tracking) routes.current.clear();
  }, [tracking, ready]);

  function place(e: ResortMapEngine) {
    if (trackingRef.current.tracking) {
      const now = performance.now();
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      for (const { staff, line, fromRoom } of trackingRef.current.markers) {
        const el = staffEls.current.get(staff.id);
        const to = line.room ? mapLayout.rooms[line.room] : undefined;
        if (!el) continue;
        if (!to) { el.style.visibility = "hidden"; continue; }
        const key = `${fromRoom}-${line.room}-${line.kind}`;
        let route = routes.current.get(staff.id);
        if (!route || route.key !== key) { route = { key, since: now }; routes.current.set(staff.id, route); }
        const from = (fromRoom ? mapLayout.rooms[fromRoom] : undefined) ?? [to[0], to[1] + 8];
        const point = trackingPoint(from, to, (now - route.since) / 1000, line.kind === "walking", reduced, staff.id);
        const p = e.trackingProject(point.x, point.z);
        el.style.visibility = p ? "visible" : "hidden";
        if (p) el.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -50%)`;
        el.style.setProperty("--staff-heading", `${point.heading}deg`);
      }
    }
    const mv = e.isMoving();
    setMoving((m) => (m === mv ? m : mv));
    const items: Item[] = [];
    for (const [num, el] of roomEls.current) {
      const at = e.roomAnchor(num);
      items.push({ el, p: at && !mv ? e.project(at) : null, main: true });
    }
    layout(items, stage.current);
  }

  // only the rooms being looked at get a label, so the model stays clear
  const shown = new Set([hoverRoom, openRoom, atRoom].filter((n): n is string => !!n));
  const labelled = wing !== null ? (byWing.get(wing) ?? []).filter((r) => shown.has(r.number)) : [];
  return (
    <div className={cn("rm3d", ready && "rm3d-on")} ref={stage} data-scene-ready={ready ? "true" : undefined} data-tracking={tracking}>
      <img className="rm-poster" src={MAP_POSTER} alt="" draggable={false} decoding="async" fetchPriority="high" />
      <div className="rm3d-canvas" ref={host} />
      <div className="rm3d-labels">
        {ready && !tracking && labelled.map((r) => {
          const st = stOf(r), meta = statusMeta[st], Icon = meta.icon;
          const who = staffAt.get(r.number);
          return (
            <button
              key={r.number}
              type="button"
              className={cn("rm-chip", meta.className, (openRoom === r.number || atRoom === r.number) && "rm-chip-open", !isMatch(r) && "rm-dim", who?.line.kind === "sos" && "rm-chip-sos")}
              ref={(el) => { if (el) roomEls.current.set(r.number, el); else roomEls.current.delete(r.number); }}
              onClick={() => go(r.number)}
              aria-label={`Room ${r.number}, ${meta.label}${who ? `, ${who.line.text}` : ""}. Open room details`}
            >
              <Icon aria-hidden="true" /><bdi>{r.number}</bdi>
              <span className="rm-chip-word">{meta.label}</span>
              {who ? <span className="rm-initials">{who.staff.initials}</span> : null}
            </button>
          );
        })}
      </div>
      {tracking && ready ? <div className="rm-staff-markers">
        {markers.filter((m) => m.line.room).map(({ staff, line }) => <Button key={staff.id} variant="hmsGhost" className={cn("rm-staff-marker", selectedStaff === staff.id && "rm-staff-marker-on", line.kind === "sos" && "rm-staff-marker-sos")} aria-label={`${staff.name}, ${line.text}, simulated position`} aria-pressed={selectedStaff === staff.id} ref={(el) => { if (el) staffEls.current.set(staff.id, el); else staffEls.current.delete(staff.id); }} onClick={() => onSelectStaff(staff.id)}><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4 34 34 20 27 6 34Z" /></svg><span>{staff.name.split(" ")[0]}</span></Button>)}
      </div> : null}

      {!ready ? (
        <p className="rm-loading" role="status">
          {failed ? "3D could not open on this device. The wing list still shows every room."
            : <><Progress className="rm-spin" aria-hidden="true" /> Loading 3D{pct > 0 && pct < 1 ? ` · ${Math.round(pct * 100)}%` : ""}</>}
        </p>
      ) : !tracking ? (
        <p className={cn("rm-hint", moving && "rm-hint-quiet")}>
          <TouchApp aria-hidden="true" />
          {wing === null ? "Pick a wing above or on the model · drag to turn" : "Pick a room in the list or on the model · drag to turn · Esc for all wings"}
        </p>
      ) : null}
      {ready && !tracking ? (
        <div className="rm-zoom" role="group" aria-label="Zoom">
          <Button variant="hmsSecondary" size="hmsIcon" aria-label="Zoom in" onClick={() => engineRef.current?.zoomBy(0.7)}><Plus aria-hidden="true" /></Button>
          <Button variant="hmsSecondary" size="hmsIcon" aria-label="Zoom out" onClick={() => engineRef.current?.zoomBy(1 / 0.7)}><Minus aria-hidden="true" /></Button>
        </div>
      ) : null}
    </div>
  );
}

/* ───────────────────────── wing drawer: the wing's rooms, glass over the right of the map ───────────────────────── */

function WingDrawer({
  wing, rooms, staff, stOf, isMatch, markers, staffAt, active, setHoverRoom, onRoom, onClose,
}: {
  wing: number;
  staff: Staff[];
  rooms: Room[];
  stOf: (r: Room) => RoomStatus;
  isMatch: (r: Room) => boolean;
  markers: Marker[];
  staffAt: Map<string, Marker>;
  active: string | null;
  setHoverRoom: (num: string | null) => void;
  onRoom: (num: string) => void;
  onClose: () => void;
}) {
  const counts = new Map<RoomStatus, number>();
  for (const r of rooms) counts.set(stOf(r), (counts.get(stOf(r)) ?? 0) + 1);
  const sorted = [...rooms].sort((a, b) => ORDER.indexOf(stOf(a)) - ORDER.indexOf(stOf(b)) || a.number.localeCompare(b.number));
  const nums = new Set(rooms.map((r) => r.number));
  const here = markers.filter((m) => m.line.room && nums.has(m.line.room));
  const nameOf = (id: string | null) => staff.find((p) => p.id === id)?.name;
  return (
    <Card variant="inset" tone="glass" className="rm-drawer" aria-label={`${wingLabel(wing)} rooms`}>
      <header className="rm-drawer-head">
        <div>
          <h3>{wingLabel(wing)}</h3>
          <p>{mapLayout.wings.find((w) => w.no === wing)?.description} · {rooms.length} rooms</p>
        </div>
        <Button variant="hmsGhost" size="hmsIcon" aria-label="Close wing" onClick={onClose}><X aria-hidden="true" /></Button>
      </header>
      <ul className="rm-counts">{ORDER.filter((k) => counts.get(k)).map((k) => <li key={k}><StatusChip status={k} compact /><b>{counts.get(k)}</b></li>)}</ul>
      <ul className="rm-rooms" onMouseLeave={() => setHoverRoom(null)}>
        {sorted.map((r) => {
          const who = staffAt.get(r.number);
          return (
            <li key={r.number}>
              <button
                type="button"
                className={cn("rm-row", active === r.number && "rm-row-on", !isMatch(r) && "rm-dim", who?.line.kind === "sos" && "rm-row-sos")}
                onMouseEnter={() => setHoverRoom(r.number)}
                onFocus={() => setHoverRoom(r.number)}
                onBlur={() => setHoverRoom(null)}
                onClick={() => onRoom(r.number)}
              >
                <bdi className="rm-row-num">{r.number}</bdi>
                <StatusChip status={stOf(r)} compact />
                <small>{who ? who.line.text : nameOf(r.attendant) ?? ""}</small>
              </button>
            </li>
          );
        })}
      </ul>
      {here.length ? (
        <section className="rm-sec">
          <h4>Attendants here · {here.length}</h4>
          <ul>
            {here.map(({ staff, line }) => (
              <li key={staff.id}>
                <button type="button" className={cn("rm-row", line.kind === "sos" && "rm-row-sos")} onClick={() => line.room && onRoom(line.room)} onMouseEnter={() => setHoverRoom(line.room ?? null)}>
                  <span className="rm-initials">{staff.initials}</span>
                  <b>{staff.name.split(" ")[0]}</b>
                  <small>{line.text}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Card>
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
