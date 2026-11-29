/*
  Live Board → "3D Map" view. Same rooms, statuses and room drawer as the default "Wings" view, drawn on the
  3D model of the resort. The 3D engine (three.js) is loaded only when this view opens, so the default board
  stays light. Status is always icon + text on an HTML label, never colour alone (AGENTS.md rule).
*/
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowBack, DeployedCode, Progress, Sos, TouchApp, Watch } from "./msym";
import { liveLine } from "@/lib/smart-engine";
import { statusMeta, wingLabel, type Room, type RoomStatus } from "@/lib/demo-data";
import { displayStatus, type HmsState } from "@/lib/hms-store";
import type { ResortMapEngine, WingInfo } from "@/lib/resort-map/engine";
import { cn } from "@/lib/utils";

/** what a wing label lists: work still to do, always with icon + number + words */
const NEEDS: { statuses: RoomStatus[]; word: string; key: RoomStatus }[] = [
  { statuses: ["DIRTY"], word: "to clean", key: "DIRTY" },
  { statuses: ["CLEANING"], word: "cleaning", key: "CLEANING" },
  { statuses: ["AWAITING_INSPECTION"], word: "AI check", key: "AWAITING_INSPECTION" },
  { statuses: ["BLOCKED_OOO", "BLOCKED_OOS"], word: "blocked", key: "BLOCKED_OOO" },
];

export function ResortMapView({
  s,
  onOpen,
  isMatch,
  openRoom,
}: {
  s: HmsState;
  onOpen: (number: string) => void;
  isMatch: (room: Room) => boolean;
  /** room whose drawer is open, so it stays lit on the map */
  openRoom?: string | null;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ResortMapEngine | null>(null);
  const wingEls = useRef(new Map<string, HTMLElement>());
  const roomEls = useRef(new Map<string, HTMLElement>());
  const staffEls = useRef(new Map<string, HTMLElement>());
  const staffRoom = useRef(new Map<string, string>());
  const [wings, setWings] = useState<WingInfo[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    let alive = true;
    const host = canvasRef.current;
    if (!host) return;
    import("@/lib/resort-map/engine")
      .then(async ({ getResortMap }) => {
        if (!alive) return;
        const engine = getResortMap();
        engineRef.current = engine;
        engine.mount(host, {
          onRoom: (num) => onOpenRef.current(num),
          onWing: (no) => setFocus(no),
          onProgress: (p) => setProgress(p),
          onFrame: () => placeLabels(engine),
        });
        await engine.ready;
        if (!alive) return;
        setWings(engine.wingList());
        setFocus(engine.focusedWing());
        setProgress(1);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      engineRef.current?.unmount();
    };
  }, []);

  useEffect(() => { engineRef.current?.setSelectedRoom(openRoom ?? null); }, [openRoom, wings]);

  function placeLabels(engine: ResortMapEngine) {
    const moving = engine.isMoving();
    const items: Item[] = [];
    for (const [key, el] of wingEls.current) {
      const [no = 0, i = 0] = key.split(":").map(Number);
      const at = engine.wingSpots(no)[i];
      items.push({ el, p: at && !moving && engine.focusedWing() === null ? engine.project(at) : null, main: i === 0 });
    }
    // wristband markers first, so they claim the spot right on their room
    const staffItems: Item[] = [];
    for (const [id, el] of staffEls.current) {
      const num = staffRoom.current.get(id);
      const at = num ? engine.roomAnchor(num) : null;
      staffItems.push({ el, p: at && !moving ? engine.project(at) : null, main: true });
    }
    for (const [num, el] of roomEls.current) {
      const at = engine.roomAnchor(num);
      items.push({ el, p: at ? engine.project(at) : null, main: true });
    }
    items.unshift(...staffItems);
    layout(items, hostRef.current);
  }
  const host = () => hostRef.current;

  const byWing = useMemo(() => {
    const m = new Map<number, Room[]>();
    for (const r of s.rooms) m.set(r.floor, [...(m.get(r.floor) ?? []), r]);
    return m;
  }, [s.rooms]);
  // where each attendant's wristband puts them (simulated from the shift): cleaning, paused, heading to a room, or SOS
  const markers = s.staff
    .filter((p) => p.active !== false && p.role === "ATTENDANT" && s.bands?.[p.id])
    .map((p) => ({ p, line: liveLine(s, p.id) }))
    .filter((m) => m.line.room && (m.line.kind !== "idle"))
    .filter((m) => focus === null ? true : Number(m.line.room!.slice(0, 1)) === focus);
  staffRoom.current = new Map(markers.map((m) => [m.p.id, m.line.room!]));
  const staffName = (id: string | null) => (id ? s.staff.find((p) => p.id === id)?.name.split(" ")[0] : undefined);
  const focused = wings.find((w) => w.no === focus) ?? null;

  const back = () => engineRef.current?.focusWing(null);

  return (
    <div
      className="resort-map"
      onKeyDown={(e) => { if (e.key === "Escape" && focus !== null) { e.stopPropagation(); back(); } }}
    >
      <div className="resort-map-stage" ref={hostRef}>
        <div className="resort-map-canvas-host" ref={canvasRef} />
        {/* wing labels: overview only */}
        <div className="resort-map-labels">
          {focus === null && wings.map((w) => {
            const rooms = byWing.get(w.no) ?? [];
            const needs = NEEDS.map((n) => ({ ...n, count: rooms.filter((r) => n.statuses.includes(displayStatus(r, s.settings))).length })).filter((n) => n.count);
            const extra = engineRef.current?.wingSpots(w.no).slice(1) ?? [];
            return [
              <button
                key={`${w.no}:0`}
                type="button"
                className="rm-wing"
                ref={(el) => { if (el) wingEls.current.set(`${w.no}:0`, el); else wingEls.current.delete(`${w.no}:0`); }}
                onClick={() => engineRef.current?.focusWing(w.no)}
                onMouseEnter={() => engineRef.current?.setHoverWing(w.no)}
                onMouseLeave={() => engineRef.current?.setHoverWing(null)}
                onFocus={() => engineRef.current?.setHoverWing(w.no)}
                onBlur={() => engineRef.current?.setHoverWing(null)}
                aria-label={`${wingLabel(w.no)}: ${needs.length ? needs.map((n) => `${n.count} ${n.word}`).join(", ") : "all rooms ready"}. Open on the map`}
              >
                <span className="rm-wing-name"><b>{wingLabel(w.no)}</b><small>{w.rooms[0]}–{w.rooms[w.rooms.length - 1]}</small></span>
                <span className="rm-needs">
                  {needs.length ? needs.map((n) => {
                    const Icon = statusMeta[n.key].icon;
                    return <span key={n.word} className={statusMeta[n.key].className}><Icon aria-hidden="true" />{n.count} {n.word}</span>;
                  }) : (() => { const Icon = statusMeta.READY.icon; return <span className="status-ready"><Icon aria-hidden="true" />All ready</span>; })()}
                </span>
              </button>,
              ...extra.map((_, i) => (
                <button
                  key={`${w.no}:${i + 1}`}
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  className="rm-wing rm-wing-mini"
                  ref={(el) => { if (el) wingEls.current.set(`${w.no}:${i + 1}`, el); else wingEls.current.delete(`${w.no}:${i + 1}`); }}
                  onClick={() => engineRef.current?.focusWing(w.no)}
                  onMouseEnter={() => engineRef.current?.setHoverWing(w.no)}
                  onMouseLeave={() => engineRef.current?.setHoverWing(null)}
                >
                  {wingLabel(w.no)}
                </button>
              )),
            ];
          })}

          {/* staff wristbands: where each attendant is now; SOS pulses */}
          {markers.map(({ p, line }) => (
            <button
              key={p.id}
              type="button"
              className={cn("rm-staff", `rm-staff-${line.kind}`)}
              ref={(el) => { if (el) staffEls.current.set(p.id, el); else staffEls.current.delete(p.id); }}
              onClick={() => line.room && onOpen(line.room)}
              title={`${p.name} · ${line.text}`}
              aria-label={`${p.name}: ${line.text}. Open room ${line.room}`}
            >
              {line.kind === "sos" ? <Sos aria-hidden="true" /> : <Watch aria-hidden="true" />}
              <span>{p.initials}</span>
              <small>{line.kind === "sos" ? "SOS" : line.kind === "walking" ? "on the way" : line.kind === "paused" ? "paused" : "cleaning"}</small>
            </button>
          ))}

          {/* room labels: focused wing only */}
          {focused && (byWing.get(focused.no) ?? []).map((r) => {
            const st = displayStatus(r, s.settings);
            const meta = statusMeta[st];
            const Icon = meta.icon;
            const who = st === "CLEANING" ? staffName(r.attendant) : undefined;
            return (
              <button
                key={r.number}
                type="button"
                className={cn("rm-room", meta.className, openRoom === r.number && "rm-room-open", !isMatch(r) && "rm-room-dim")}
                ref={(el) => { if (el) roomEls.current.set(r.number, el); else roomEls.current.delete(r.number); }}
                onClick={() => onOpen(r.number)}
                onMouseEnter={() => engineRef.current?.setHoverRoom(r.number)}
                onMouseLeave={() => engineRef.current?.setHoverRoom(null)}
                onFocus={() => engineRef.current?.setHoverRoom(r.number)}
                onBlur={() => engineRef.current?.setHoverRoom(null)}
                title={`Room ${r.number} · ${meta.label}${who ? ` · ${who}` : ""}`}
                aria-label={`Room ${r.number}, ${meta.label}${who ? `, ${who} cleaning` : ""}. Open room details`}
              >
                <Icon aria-hidden="true" />
                <bdi>{r.number}</bdi>
                <span className="rm-room-status">{meta.label}{who ? ` · ${who}` : ""}</span>
              </button>
            );
          })}
        </div>

        <div className="resort-map-bar">
          {focused ? (
            <>
              <button type="button" className="rm-back" onClick={back}><ArrowBack aria-hidden="true" /> All wings</button>
              <span className="rm-crumb"><b>{wingLabel(focused.no)}</b> · {focused.description}</span>
            </>
          ) : (
            <span className="rm-crumb"><b>Marsa Dhahab</b> · {wings.length || 5} wings · {s.rooms.length} rooms</span>
          )}
        </div>

        {focused ? (
          <ul className="resort-map-legend" aria-label="Room status key">
            {Array.from(new Set((byWing.get(focused.no) ?? []).map((r) => displayStatus(r, s.settings)))).map((st) => {
              const Icon = statusMeta[st].icon;
              const n = (byWing.get(focused.no) ?? []).filter((r) => displayStatus(r, s.settings) === st).length;
              return <li key={st} className={statusMeta[st].className}><Icon aria-hidden="true" />{statusMeta[st].label} · {n}</li>;
            })}
          </ul>
        ) : null}

        <p className="resort-map-hint">
          <TouchApp aria-hidden="true" />
          {focused ? "Click a room for its details · drag to turn · Esc for all wings" : "Click a wing to zoom in · drag to turn · scroll to zoom"}
        </p>

        {progress < 1 || failed ? (
          <div className="resort-map-loading" role="status">
            {failed ? (
              <><DeployedCode aria-hidden="true" /> The 3D map could not load on this device. Use the Wings view.</>
            ) : (
              <><Progress className="rm-spin" aria-hidden="true" /> Loading the resort map{progress > 0 ? ` · ${Math.round(progress * 100)}%` : ""}</>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** candidate label offsets, in label widths / heights from the anchor, nearest first */
const OFFSETS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const dx of [0, -0.5, 0.5, -1, 1, -1.5, 1.5]) for (const dy of [0, -1, 1, -2, 2]) out.push([dx, dy]);
  return out.sort((a, b) => Math.hypot(a[0] * 2, a[1]) - Math.hypot(b[0] * 2, b[1]));
})();
type Item = { el: HTMLElement; p: [number, number] | null; main: boolean };
/** Pin each label above its point, keep it inside the map, and nudge labels up so none sit on top of another.
 *  All reads happen before any write, so the browser lays out once per frame. */
function layout(items: Item[], host: HTMLElement | null) {
  if (!host) return;
  const W = host.clientWidth, H = host.clientHeight;
  const boxes = items.map((it) => ({ it, w: it.el.offsetWidth, h: it.el.offsetHeight, x: 0, y: 0 }));
  const shown = boxes.filter((b) => b.it.p && b.it.p[1] > 0 && b.it.p[1] < H);
  // main labels claim space first, then the small extra wing name tags; lower on screen wins ties
  shown.sort((a, b) => Number(b.it.main) - Number(a.it.main) || b.it.p![1] - a.it.p![1]);
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const hits = (r: { x0: number; x1: number; y0: number; y1: number }) => placed.some((q) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0);
  for (const b of shown) {
    const half = b.w / 2 + 6;
    const ax = Math.min(W - half, Math.max(half, b.it.p![0])), ay = b.it.p![1];
    // nearest free spot around the anchor: same place first, then small steps up, sideways, down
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
