/*
  Live Board → Map view. Two steps, like a street map:
  1. Opens instantly as a flat 2D map seen straight from above (a pre-rendered picture of the Blender model,
     north up, portrait), with one small marker per wing. Pan by dragging, zoom with the buttons, Ctrl + scroll
     or double-click. Zoomed in, the markers turn into room chips.
  2. Picking a wing tilts into the 3D model (three.js), loaded quietly in the background while the 2D map is open.
  Everything the map leaves out (full counts per wing, rooms that need work, where each attendant is, SOS) is in
  the side panel next to the map, so the map itself stays calm. Status is always icon + words, never colour alone.
*/
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ArrowBack, CheckCircle2, ClipboardList, Minus, Plus, Progress, Sos, TouchApp } from "./msym";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "./status";
import { liveLine, type LiveLine } from "@/lib/smart-engine";
import { statusMeta, wingLabel, type Room, type RoomStatus, type Staff } from "@/lib/demo-data";
import { displayStatus, type HmsState } from "@/lib/hms-store";
import type { ResortMapEngine } from "@/lib/resort-map/engine";
import { MAP_IMAGE, mapLayout } from "@/lib/resort-map/layout";
import { cn } from "@/lib/utils";

/** work still to do in a wing */
const TODO: RoomStatus[] = ["DIRTY", "CLEANING", "AWAITING_INSPECTION", "BLOCKED_OOO", "BLOCKED_OOS"];
const ORDER: RoomStatus[] = ["BLOCKED_OOO", "BLOCKED_OOS", "DIRTY", "CLEANING", "AWAITING_INSPECTION", "DND", "OCCUPIED", "READY"];
const ROOM_ZOOM = 2.4; // from this zoom the 2D map shows room chips instead of wing markers
const { bounds: B } = mapLayout;
const WORLD_W = B.maxX - B.minX, WORLD_H = B.maxZ - B.minZ;

type View = { k: number; x: number; y: number };
type Marker = { staff: Staff; line: LiveLine };

export function ResortMapView({
  s,
  onOpen,
  isMatch,
  openRoom,
}: {
  s: HmsState;
  onOpen: (number: string) => void;
  isMatch: (room: Room) => boolean;
  /** room whose drawer is open, so it stays lit */
  openRoom?: string | null;
}) {
  const [wing, setWing] = useState<number | null>(null); // null = flat 2D map of the whole resort
  const [hover, setHover] = useState<number | null>(null);
  const [shown3d, setShown3d] = useState(false); // 3D is drawn and covers the 2D map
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
  usePreloadResort3D();

  const back = () => { setWing(null); setShown3d(false); };

  return (
    <div className="resort-map" onKeyDown={(e) => { if (e.key === "Escape" && wing !== null) { e.stopPropagation(); back(); } }}>
      <Card variant="inset" padding="none" tone="media" className="resort-map-stage">
        <FlatMap
          s={s}
          byWing={byWing}
          stOf={stOf}
          isMatch={isMatch}
          staffAt={staffAt}
          sosWings={sosWings}
          hover={hover}
          setHover={setHover}
          onWing={setWing}
          onOpen={onOpen}
          hidden={wing !== null && shown3d}
          pendingWing={wing}
        />
        {wing !== null ? (
          <Resort3D
            key="3d"
            wing={wing}
            rooms={byWing.get(wing) ?? []}
            stOf={stOf}
            isMatch={isMatch}
            staffAt={staffAt}
            onOpen={onOpen}
            openRoom={openRoom ?? null}
            onBack={back}
            onReady={() => setShown3d(true)}
          />
        ) : null}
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
        onWing={setWing}
        onOpen={onOpen}
        onBack={back}
      />
    </div>
  );
}

/* ───────────────────────── 2D: the flat map ───────────────────────── */

function FlatMap({
  byWing, stOf, isMatch, staffAt, sosWings, hover, setHover, onWing, onOpen, hidden, pendingWing,
}: {
  s: HmsState;
  byWing: Map<number, Room[]>;
  stOf: (r: Room) => RoomStatus;
  isMatch: (r: Room) => boolean;
  staffAt: Map<string, Marker>;
  sosWings: Set<number>;
  hover: number | null;
  setHover: (n: number | null) => void;
  onWing: (n: number) => void;
  onOpen: (num: string) => void;
  hidden: boolean;
  pendingWing: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const [ctrlHint, setCtrlHint] = useState(false);

  // the picture fits the height (portrait), centred
  const baseH = size.h, baseW = baseH * (WORLD_W / WORLD_H);
  const fit = useCallback((k: number, x: number, y: number): View => {
    const w = baseW * k, h = baseH * k, m = 48;
    const cx = w <= size.w ? (size.w - w) / 2 : Math.min(m, Math.max(size.w - w - m, x));
    const cy = h <= size.h ? (size.h - h) / 2 : Math.min(m, Math.max(size.h - h - m, y));
    return { k, x: cx, y: cy };
  }, [baseW, baseH, size.w, size.h]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { setView((v) => fit(v.k, v.x, v.y)); }, [fit]);

  const zoomAt = useCallback((factor: number, px: number, py: number) => {
    setView((v) => {
      const k = Math.min(4, Math.max(1, v.k * factor));
      return fit(k, px - ((px - v.x) * k) / v.k, py - ((py - v.y) * k) / v.k);
    });
  }, [fit]);

  // Ctrl / ⌘ + scroll zooms (plain scroll keeps scrolling the page, like an embedded street map)
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) { setCtrlHint(true); clearTimeout(t); t = setTimeout(() => setCtrlHint(false), 1200); return; }
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { el.removeEventListener("wheel", onWheel); clearTimeout(t); };
  }, [zoomAt]);

  const down = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    if (d.moved) setView(fit(view.k, d.vx + dx, d.vy + dy));
  };
  const up = () => { setTimeout(() => { drag.current = null; }, 0); };
  const dragged = () => !!drag.current?.moved;

  // world metres → pixels in the map box
  const px = (x: number, z: number): [number, number] => [
    view.x + ((x - B.minX) / WORLD_W) * baseW * view.k,
    view.y + ((z - B.minZ) / WORLD_H) * baseH * view.k,
  ];
  const showRooms = view.k >= ROOM_ZOOM;

  return (
    <div
      ref={box}
      className={cn("rm2d", hidden && "rm2d-under")}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={(e) => { const r = box.current!.getBoundingClientRect(); zoomAt(1.8, e.clientX - r.left, e.clientY - r.top); }}
      aria-hidden={hidden || undefined}
    >
      <div className="rm2d-layer" style={{ width: baseW, height: baseH, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
        <img src={MAP_IMAGE} alt="" draggable={false} decoding="async" fetchPriority="high" />
        <svg viewBox={`${B.minX} ${B.minZ} ${WORLD_W} ${WORLD_H}`} preserveAspectRatio="none" aria-hidden="true">
          {mapLayout.wings.map((w) =>
            w.hulls.map((h, i) => (
              <polygon
                key={`${w.no}-${i}`}
                points={h.map(([x, z]) => `${x},${z}`).join(" ")}
                className={cn("rm2d-hull", (hover === w.no || pendingWing === w.no) && "rm2d-hull-on")}
                onPointerEnter={() => setHover(w.no)}
                onPointerLeave={() => setHover(null)}
                onClick={() => { if (!dragged()) onWing(w.no); }}
              />
            )),
          )}
        </svg>
      </div>

      {/* overview: one calm marker per wing */}
      {!showRooms && mapLayout.wings.map((w) => {
        const rooms = byWing.get(w.no) ?? [];
        const todo = rooms.filter((r) => TODO.includes(stOf(r))).length;
        const sos = sosWings.has(w.no);
        const spot = w.spots[0];
        if (!spot) return null;
        const [x, y] = px(spot[0], spot[1]);
        return (
          <button
            key={w.no}
            type="button"
            className={cn("rm-pin", hover === w.no && "rm-pin-on", sos && "rm-pin-sos")}
            style={{ left: x, top: y }}
            onClick={() => onWing(w.no)}
            onMouseEnter={() => setHover(w.no)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(w.no)}
            onBlur={() => setHover(null)}
            aria-label={`${wingLabel(w.no)}: ${sos ? "SOS, " : ""}${todo ? `${todo} rooms to do` : "all ready"}. Open in 3D`}
          >
            <b>{wingLabel(w.no).replace(" Wing", "")}</b>
            {sos ? <span className="rm-pin-tag rm-tag-sos"><Sos aria-hidden="true" />SOS</span> : null}
            {todo ? <span className="rm-pin-tag"><ClipboardList aria-hidden="true" />{todo} to do</span>
              : <span className="rm-pin-tag status-ready"><CheckCircle2 aria-hidden="true" />Ready</span>}
          </button>
        );
      })}

      {/* zoomed in: room chips (icon + number), attendant initials on their room */}
      {showRooms && Object.entries(mapLayout.rooms).map(([num, [x, z]]) => {
        const room = byWing.get(Number(num.slice(0, 1)))?.find((r) => r.number === num);
        if (!room) return null;
        const [l, t] = px(x, z);
        if (l < -40 || t < -20 || l > size.w + 40 || t > size.h + 20) return null;
        const st = stOf(room), meta = statusMeta[st], Icon = meta.icon;
        const who = staffAt.get(num);
        return (
          <button
            key={num}
            type="button"
            className={cn("rm-chip", meta.className, !isMatch(room) && "rm-dim", who?.line.kind === "sos" && "rm-chip-sos")}
            style={{ left: l, top: t }}
            onClick={() => onOpen(num)}
            title={`Room ${num} · ${meta.label}${who ? ` · ${who.staff.name}` : ""}`}
            aria-label={`Room ${num}, ${meta.label}${who ? `, ${who.line.text}` : ""}. Open room details`}
          >
            <Icon aria-hidden="true" /><bdi>{num}</bdi>
            {who ? <span className="rm-initials">{who.staff.initials}</span> : null}
          </button>
        );
      })}

      <div className="rm-zoom" role="group" aria-label="Zoom">
        <Button variant="hmsSecondary" size="hmsIcon" aria-label="Zoom in" onClick={() => zoomAt(1.6, size.w / 2, size.h / 2)}><Plus aria-hidden="true" /></Button>
        <Button variant="hmsSecondary" size="hmsIcon" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.6, size.w / 2, size.h / 2)}><Minus aria-hidden="true" /></Button>
      </div>
      <p className="rm-hint">
        <TouchApp aria-hidden="true" />
        {ctrlHint ? "Hold Ctrl (⌘ on Mac) and scroll to zoom" : showRooms ? "Click a room for its details · drag to move" : "Click a wing to open it in 3D · drag to move · zoom in for rooms"}
      </p>
    </div>
  );
}

/* ───────────────────────── 3D: one wing in the model ───────────────────────── */

let preload: Promise<ResortMapEngine> | null = null;
/** start downloading and preparing the 3D model without blocking the page */
function loadEngine() {
  if (!preload) preload = import("@/lib/resort-map/engine").then(async ({ getResortMap }) => {
    const e = getResortMap();
    await e.ready;
    e.warm();
    return e;
  });
  return preload;
}
/** called once the 2D map is on screen: fetch the model when the browser is idle */
export function usePreloadResort3D() {
  useEffect(() => {
    const idle = (cb: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 1500));
    const t = setTimeout(() => idle(() => { loadEngine().catch(() => undefined); }), 800);
    return () => clearTimeout(t);
  }, []);
}

function Resort3D({
  wing, rooms, stOf, isMatch, staffAt, onOpen, openRoom, onBack, onReady,
}: {
  wing: number;
  rooms: Room[];
  stOf: (r: Room) => RoomStatus;
  isMatch: (r: Room) => boolean;
  staffAt: Map<string, Marker>;
  onOpen: (num: string) => void;
  openRoom: string | null;
  onBack: () => void;
  onReady: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ResortMapEngine | null>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pct, setPct] = useState(0);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    let alive = true;
    const iv = setInterval(() => { const e = engineRef.current ?? null; if (e) setPct(e.loaded); }, 200);
    import("@/lib/resort-map/engine").then(({ getResortMap }) => { if (alive) engineRef.current = getResortMap(); });
    loadEngine()
      .then((e) => {
        if (!alive || !host.current) return;
        engineRef.current = e;
        e.mount(host.current, {
          onRoom: (num) => onOpenRef.current(num),
          onWing: () => undefined,
          onFrame: () => place(e),
        });
        e.snapOverhead();
        e.focusWing(wing);
        setReady(true);
        onReady();
      })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; clearInterval(iv); engineRef.current?.unmount(); };
    // the wing is fixed for this mount (keyed); switching wings inside 3D re-focuses below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (ready) engineRef.current?.focusWing(wing); }, [wing, ready]);
  useEffect(() => { if (ready) engineRef.current?.setSelectedRoom(openRoom); }, [openRoom, ready]);

  function place(e: ResortMapEngine) {
    const items: Item[] = [];
    for (const [num, el] of els.current) {
      const at = e.roomAnchor(num);
      items.push({ el, p: at && !e.isMoving() ? e.project(at) : null, main: true });
    }
    layout(items, stage.current);
  }

  return (
    <div className={cn("rm3d", ready && "rm3d-on")} ref={stage}>
      <div className="rm3d-canvas" ref={host} />
      <div className="rm3d-labels">
        {ready && rooms.map((r) => {
          const st = stOf(r), meta = statusMeta[st], Icon = meta.icon;
          const who = staffAt.get(r.number);
          return (
            <button
              key={r.number}
              type="button"
              className={cn("rm-chip", meta.className, openRoom === r.number && "rm-chip-open", !isMatch(r) && "rm-dim", who?.line.kind === "sos" && "rm-chip-sos")}
              ref={(el) => { if (el) els.current.set(r.number, el); else els.current.delete(r.number); }}
              onClick={() => onOpen(r.number)}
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
      <div className="rm-bar">
        <Button variant="hmsSecondary" size="hmsSm" onClick={onBack}><ArrowBack aria-hidden="true" /> All wings</Button>
        <span><b>{wingLabel(wing)}</b></span>
      </div>
      {!ready ? (
        <p className="rm-loading" role="status">
          {failed ? "3D could not open on this device. The 2D map and the side panel still show everything."
            : <><Progress className="rm-spin" aria-hidden="true" /> Opening {wingLabel(wing)} in 3D{pct > 0 && pct < 1 ? ` · ${Math.round(pct * 100)}%` : ""}</>}
        </p>
      ) : (
        <p className="rm-hint"><TouchApp aria-hidden="true" />Click a room for its details · drag to turn · Esc for all wings</p>
      )}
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
  const shown = boxes.filter((b) => b.it.p && b.it.p[1] > 0 && b.it.p[1] < H);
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
