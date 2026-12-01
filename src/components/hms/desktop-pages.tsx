import { lateBy } from "@/lib/guest-services";
import { ItemThumbs, requestTitle } from "./guest-request-bits";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ShieldAlert,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Footprints,
  Send,
  Filter,
  LayoutGrid,
  MapIcon,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
  X,
  Zap,
} from "./msym";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectField } from "./fields";
import { AI_INSPECTOR_ID, AI_INSPECTOR_NAME, inspectionPoints, wingLabel, fmtDuration, fmtTime, type GuestRequest, personaStaff, property, type Room, type RoomStatus, statusMeta } from "@/lib/demo-data";
import {
  activeMinutes,
  actorFor,
  anomalyLabel,
  checklistProgress,
  demoNow,
  displayStatus,
  escalations,
  hms,
  isReady,
  roomCredits,
  staffName,
  stdMinutes,
  useHms,
} from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { EmptyState } from "./demo-states";
import {
  EventLogDialog,
  SendRequestDialog,
  StaffDayDialog,
} from "./desktop-dialogs";
import { DesktopShell, useDesktop } from "./desktop-shell";
import { FloorBoard, RoomBadges, statusClass } from "./room-components";
import { ResortMapView } from "./resort-map-view";
import { ReportsContent } from "./reports-page";
import { NotificationBell } from "./notifications";
import { StatusChip } from "./status";
import { StaffAvatar, photos } from "./illustrations";
import { ArrivalsPanel, AssistantButton, AutopilotPanel, MinibarChargesPanel, MorningBriefing, QrSourceTag } from "./smart-panels";
import { BEHIND_MIN, liveLine, teamPace } from "@/lib/smart-engine";
import { Card } from "@/components/ui/card";

const KPI_STATUSES: { status: RoomStatus; label: string; helper: (n: number, s: ReturnType<typeof useHms>) => string; group?: RoomStatus[] }[] = [
  { status: "READY", label: "Ready", helper: () => "trusted for check-in" },
  { status: "AWAITING_INSPECTION", label: "AI check", helper: () => "photo being checked" },
  { status: "CLEANING", label: "Cleaning", helper: (_, s) => `${s.rooms.filter((r) => r.hk === "PAUSED").length} paused` },
  { status: "DIRTY", label: "Dirty", helper: () => "not started" },
  { status: "BLOCKED_OOO", label: "Blocked", helper: () => "OOO / OOS", group: ["BLOCKED_OOO", "BLOCKED_OOS"] },
];

const DAY = "Wednesday, 23 September";

/* ───────────────────────── Welcome hero ───────────────────────── */

function WelcomeHero() {
  const s = useHms();
  const { openRoom } = useDesktop();
  const me = s.staff.find((p) => p.id === personaStaff[s.desktopPersona as keyof typeof personaStaff]) ?? s.staff.find((p) => p.id === personaStaff.Manager);
  const now = demoNow(s);
  const sellable = s.rooms.filter((r) => !r.block);
  const ready = s.rooms.filter((r) => isReady(s, r)).length;
  const pct = sellable.length ? Math.round((ready / sellable.length) * 100) : 0;
  const waiting = s.rooms.filter((r) => r.queue).length;
  const arrivals = s.rooms.filter((r) => r.arrival).length;
  const hour = Math.floor(now / 60);
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <Card asChild padding="lg" tone="media"><section className="welcome-hero" aria-label="Today at a glance">
      <img src={photos.majlisLuxury} alt="" className="welcome-scene" width={1920} height={768} />
      <div className="welcome-copy">
        <span>{hello},</span>
        <h2>{me?.name ?? "Welcome back"}</h2>
        <p className="welcome-date"><CalendarDays aria-hidden="true" /> {DAY}<span aria-hidden="true">·</span><span>Live · {fmtTime(now)} <small>(simulated)</small></span></p>
        <p>
          {waiting ? <><b>{waiting} guest{waiting > 1 ? "s" : ""}</b> waiting in the lobby. </> : null}
          <b>{arrivals}</b> arrivals still need a room today.
        </p>
      </div>
      <div className="welcome-gauge" role="img" aria-label={`${ready} of ${sellable.length} sellable rooms ready, ${pct}%`}>
        <svg viewBox="0 0 128 128" aria-hidden="true">
          <defs>
            <linearGradient id="gauge-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--md-sky-soft)" />
              <stop offset="1" stopColor="var(--md-sky)" />
            </linearGradient>
          </defs>
          <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="10" />
          <circle cx="64" cy="64" r={r} fill="none" stroke="url(#gauge-grad)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(c * pct) / 100} ${c}`} transform="rotate(-90 64 64)" />
        </svg>
        <div><CheckCircle2 aria-hidden="true" /><strong>{pct}%</strong><small>{ready} of {sellable.length} rooms ready</small></div>
      </div>
      <div className="welcome-tools">
        <AssistantButton onPhoto onOpenRoom={openRoom} />
        <NotificationBell onPhoto />
      </div>
    </section></Card>
  );
}

/* ───────────────────────── Live Board ───────────────────────── */

export function BoardPage() {
  return (
    <DesktopShell title="Live Board" eyebrow={DAY}>
      <BoardContent />
    </DesktopShell>
  );
}

/** Wings or Map. The board always opens on Wings (owner, 2026-12-01): Map is a view you switch to, not a remembered default. */
function useBoardView() {
  return useState<"wings" | "map">("wings");
}

function BoardContent() {
  const s = useHms();
  const { openRoom, openRoomNumber } = useDesktop();
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useBoardView();
  const [statuses, setStatuses] = useState<RoomStatus[]>([]);
  const [floor, setFloor] = useState("all");
  const [attendant, setAttendant] = useState("all");
  const [flag, setFlag] = useState<"none" | "queue" | "anomaly" | "unassigned">("none");
  const [logOpen, setLogOpen] = useState(false);
  const statusOf = (r: Room) => displayStatus(r, s.settings);
  const activeFilters = statuses.length + (floor !== "all" ? 1 : 0) + (attendant !== "all" ? 1 : 0) + (flag !== "none" ? 1 : 0);
  const isMatch = (r: Room) =>
    (!statuses.length || statuses.includes(statusOf(r))) &&
    (floor === "all" || String(r.floor) === floor) &&
    (attendant === "all" || r.attendant === attendant) &&
    (flag === "none" || (flag === "queue" && !!r.queue) || (flag === "anomaly" && r.anomalies.length > 0) || (flag === "unassigned" && !r.attendant));
  const matches = s.rooms.filter(isMatch).length;
  const toggleStatus = (group: RoomStatus[]) =>
    setStatuses((cur) => (group.every((g) => cur.includes(g)) ? cur.filter((c) => !group.includes(c)) : Array.from(new Set([...cur, ...group]))));
  const clear = () => {
    setStatuses([]);
    setFloor("all");
    setAttendant("all");
    setFlag("none");
  };
  const recent = s.events.filter((e) => e.type !== "SENSOR_PRESENCE").slice(-5).reverse();
  const staff = s.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");

  return (
    <>
      <WelcomeHero />
      <MorningBriefing />

      <Card asChild><section className="readiness-ribbon" aria-label="Room status summary">
        {(() => {
          const counts = KPI_STATUSES.map((kpi) => {
            const group = kpi.group ?? [kpi.status];
            return { kpi, group, value: s.rooms.filter((r) => group.includes(statusOf(r))).length };
          });
          return (
            <>
              <div className="ribbon-bar" aria-hidden="true">
                {counts.map(({ kpi, value }) =>
                  value ? <span key={kpi.label} className={statusMeta[kpi.status].className} style={{ flexGrow: value }} /> : null,
                )}
              </div>
              <div className="ribbon-legend">
                {counts.map(({ kpi, group, value }) => {
                  const Icon = statusMeta[kpi.status].icon;
                  const on = group.every((g) => statuses.includes(g));
                  return (
                    <button type="button" className={cn("ribbon-item", on && "ribbon-item-on")} key={kpi.label} onClick={() => toggleStatus(group)} aria-pressed={on}>
                      <span className={cn("ribbon-swatch", statusMeta[kpi.status].className)}><Icon aria-hidden="true" /></span>
                      <strong>{value}</strong>
                      <span className="ribbon-label">{kpi.label}<small>{kpi.helper(value, s)}</small></span>
                    </button>
                  );
                })}
                <p className="ribbon-total">
                  <strong>{s.rooms.length}</strong> keys · {s.rooms.filter((r) => r.occupancy === "OCCUPIED").length} occupied · {s.staff.length} staff on shift
                </p>
              </div>
            </>
          );
        })()}
      </section></Card>

      <div className="board-workspace">
        <Card asChild padding="none"><section className="board-panel board-panel-ops">
          <div className="section-heading">
            <div><h2>Rooms by wing</h2><p>Open a room for its status, who cleaned it and its AI inspection.</p></div>
            <div className="toolbar-actions">
              <div className="segmented segmented-inline board-view-switch" role="radiogroup" aria-label="Rooms view">
                <button type="button" role="radio" aria-checked={view === "wings"} className={cn(view === "wings" && "segmented-on")} onClick={() => setView("wings")}>
                  <LayoutGrid aria-hidden="true" /> Wings
                </button>
                <button type="button" role="radio" aria-checked={view === "map"} className={cn(view === "map" && "segmented-on")} onClick={() => setView("map")}>
                  <MapIcon aria-hidden="true" /> Map
                </button>
              </div>
              <Button variant={showFilters || activeFilters ? "hmsSecondary" : "hmsGhost"} size="hmsMd" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
                <Filter aria-hidden="true" /> Filters{activeFilters ? ` · ${activeFilters}` : ""}
              </Button>
            </div>
          </div>
          {showFilters ? (
            <Card asChild variant="inset"><section className="filter-panel" aria-label="Board filters">
              <div className="filter-group">
                <span>Status</span>
                {(["READY", "AWAITING_INSPECTION", "CLEANING", "DIRTY", "OCCUPIED", "DND", "BLOCKED_OOO", "BLOCKED_OOS"] as RoomStatus[]).map((st) => (
                  <button type="button" key={st} className={cn("filter-chip", statuses.includes(st) && "filter-chip-on")} onClick={() => toggleStatus([st])}>
                    {statusMeta[st].label}
                  </button>
                ))}
              </div>
              <div className="filter-group">
                <span>Wing</span>
                <SelectField aria-label="Wing" value={floor} onChange={setFloor} options={[{ value: "all", label: "All wings" }, ...[1, 2, 3, 4, 5].map((f) => ({ value: String(f), label: wingLabel(f) }))]} />
                <span>Housekeeper</span>
                <SelectField aria-label="Housekeeper" value={attendant} onChange={setAttendant} options={[{ value: "all", label: "Everyone" }, ...staff.map((p) => ({ value: p.id, label: p.name }))]} />
                <span>Flag</span>
                <SelectField
                  aria-label="Flag"
                  value={flag}
                  onChange={(v) => setFlag(v as typeof flag)}
                  options={[
                    { value: "none", label: "Any" },
                    { value: "queue", label: "Queue rooms" },
                    { value: "anomaly", label: "Accountability signals" },
                    { value: "unassigned", label: "Unassigned" },
                  ]}
                />
                {activeFilters ? <Button variant="hmsGhost" size="hmsSm" onClick={clear}><X aria-hidden="true" /> Clear</Button> : null}
              </div>
            </section></Card>
          ) : null}
          {view === "map" ? (
            <ResortMapView s={s} onOpen={(n) => openRoom(n, { overlay: "clear" })} isMatch={isMatch} openRoom={openRoomNumber} />
          ) : matches === 0 ? (
            <EmptyState title="No rooms match these filters" action="Clear filters" onAction={clear} />
          ) : (
            <FloorBoard s={s} rooms={s.rooms} onOpen={openRoom} isMatch={isMatch} />
          )}
        </section></Card>
        <Card asChild padding="none" tone="media"><aside className="timeline-panel" aria-label="Recent housekeeping activity">
          <div className="timeline-heading">
            <div><h2>Staff timeline</h2></div>
            <Button variant="hmsGhost" size="hmsSm" onClick={() => setLogOpen(true)}>View all</Button>
          </div>
          <div className="timeline-list">
            {recent.map((event) => (
              <button type="button" key={event.id} onClick={() => (event.room ? openRoom(event.room) : setLogOpen(true))}>
                <span><CheckCircle2 aria-hidden="true" /></span>
                <div><h3>{event.room ? `${event.room} · ` : ""}{event.text}</h3><p>{staffName(s, event.actor)}</p></div>
                <time>{fmtTime(event.at)}</time>
              </button>
            ))}
          </div>
        </aside></Card>
      </div>
      <EventLogDialog open={logOpen} onOpenChange={setLogOpen} onOpenRoom={openRoom} />
    </>
  );
}

/* ───────────────────────── Team ───────────────────────── */

export function TeamPage() {
  return (
    <DesktopShell title="Team Progress" eyebrow="On shift · 8 attendants · every room checked by AI photo inspection">
      <TeamContent />
    </DesktopShell>
  );
}

function TeamContent() {
  const s = useHms();
  const { openRoom } = useDesktop();
  const navigate = useNavigate();
  const [staffId, setStaffId] = useState<string | null>(null);
  const attendants = s.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const aiInspections = s.rooms
    .flatMap((r) => r.inspections.filter((i) => i.by === AI_INSPECTOR_ID).map((i) => ({ room: r, ins: i })))
    .sort((a, b) => b.ins.at - a.ins.at);
  const aiAvg = aiInspections.length ? Math.round(aiInspections.reduce((sum, x) => sum + x.ins.score, 0) / aiInspections.length) : null;
  const signals = s.rooms.filter((r) => r.anomalies.length);
  return (
    <>
      <Card asChild><section className="content-panel">
        <div className="section-heading">
          <div><h2>Housekeeper progress</h2><p>Click a person for their full day: rooms, durations, skipped items, AI inspection scores.</p></div>
          <Button variant="hmsPrimary" size="hmsLg" onClick={() => void navigate({ to: "/app/assign" })}><Users aria-hidden="true" /> Manage shift</Button>
        </div>
        <Card asChild variant="inset" padding="none"><div className="data-table">
          <div className="table-row table-header team-row"><span>Team member</span><span>Progress</span><span>Live · wristband</span><span>Credits</span><span>AI score</span><span>Signals</span></div>
          {attendants.map((person) => {
            const rooms = s.rooms.filter((r) => r.attendant === person.id);
            const done = rooms.filter((r) => r.hk === "CLEAN" || r.hk === "INSPECTED").length;
            const live = liveLine(s, person.id);
            const ins = rooms.flatMap((r) => r.inspections);
            const avg = ins.length ? Math.round(ins.reduce((sum, i) => sum + i.score, 0) / ins.length) : null;
            const signals = rooms.filter((r) => r.anomalies.length).length;
            const credits = rooms.reduce((sum, r) => sum + roomCredits(r), 0);
            return (
              <button type="button" className="table-row team-row" key={person.id} onClick={() => setStaffId(person.id)}>
                <span className="staff-cell"><StaffAvatar staff={person} /><span className="staff-cell-text"><b>{person.name}</b><small>{s.bands[person.id]?.band ?? "No band"}</small></span></span>
                <span><bdi>{done}/{rooms.length}</bdi><em><i style={{ inlineSize: `${rooms.length ? Math.round((done / rooms.length) * 100) : 0}%` }} /></em></span>
                <span className={cn("live-line", `live-${live.kind}`)}><i aria-hidden="true" />{live.text}</span>
                <span className={cn(credits > s.settings.targetCredits && "over-target")}>{credits.toFixed(1)}</span>
                <span>{avg === null ? "—" : `${avg}/100`}</span>
                <span>{signals ? <strong className="signal"><AlertTriangle aria-hidden="true" /> {signals} signal{signals > 1 ? "s" : ""}</strong> : "Clear"}</span>
              </button>
            );
          })}
        </div></Card>
      </section></Card>
      <Card asChild><section className="content-panel">
        <div className="section-heading"><div><h2>AI photo inspection</h2><p>Each attendant photographs the finished room; {AI_INSPECTOR_NAME} checks all {inspectionPoints.length} points and releases it to the front desk.</p></div></div>
        <div className="ai-grid">
          <Card asChild variant="inset"><article>
            <div className="staff-cell"><i><Sparkles aria-hidden="true" /></i><b>{AI_INSPECTOR_NAME}</b></div>
            <p>Today</p>
            <div className="mini-kpis">
              <Card asChild variant="inset" padding="sm"><div><strong>{aiInspections.length}</strong><span>Rooms inspected</span></div></Card>
              <Card asChild variant="inset" padding="sm"><div><strong>{aiAvg ?? "—"}</strong><span>Avg score</span></div></Card>
              <Card asChild variant="inset" padding="sm"><div><strong>100%</strong><span>Passed first photo</span></div></Card>
            </div>
          </article></Card>
          <Card asChild variant="inset"><article>
            <div className="staff-cell"><i><CheckCircle2 aria-hidden="true" /></i><b>Latest inspections</b></div>
            <p>Open a room for its AI report</p>
            <div className="chip-row">
              {aiInspections.slice(0, 12).map(({ room, ins }) => (
                <button type="button" className="room-chip" key={`${room.number}-${ins.at}`} onClick={() => openRoom(room.number)}>{room.number} · {ins.score}</button>
              ))}
            </div>
          </article></Card>
        </div>
      </section></Card>
      <Card asChild><section className="content-panel">
        <div className="section-heading"><div><h2>Accountability signals</h2><p>Raised automatically when a room looks too fast or bulk-ticked. Never blocks the housekeeper; review with them.</p></div></div>
        {signals.length === 0 ? <EmptyState title="No signals today" /> : (
          <div className="signal-list">
            {signals.map((r) => (
              <Card asChild variant="inset" key={r.number}><button type="button" onClick={() => openRoom(r.number)}>
                <AlertTriangle aria-hidden="true" />
                <div><strong>Room {r.number} · {staffName(s, r.attendant)}</strong><span>{r.anomalies.map((a) => anomalyLabel[a]).join(" · ")}</span></div>
                <span>{fmtDuration(activeMinutes(s, r))} vs std {stdMinutes(r)} min · {checklistProgress(s, r).done}/{checklistProgress(s, r).total} items</span>
              </button></Card>
            ))}
          </div>
        )}
      </section></Card>
      <StaffDayDialog staffId={staffId} onClose={() => setStaffId(null)} onOpenRoom={openRoom} />
    </>
  );
}

/* ───────────────────────── Assignment ───────────────────────── */

export function AssignPage() {
  return (
    <DesktopShell title="Assignment Board" eyebrow="Morning shift · balanced by workload">
      <AssignContent />
    </DesktopShell>
  );
}

function AssignContent() {
  const s = useHms();
  const { openRoom } = useDesktop();
  const actor = actorFor(s, "desktop");
  const [selected, setSelected] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const attendants = s.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const active = (r: Room) => !r.block && !(r.hk === "INSPECTED" && r.occupancy === "VACANT") && !(r.hk === "INSPECTED" && r.taskType === "STAYOVER");
  const unassigned = s.rooms.filter((r) => !r.attendant && active(r));
  const move = (number: string, to: string | null) => {
    hms.assignRoom(number, to, actor);
    setSelected(null);
  };
  const dropProps = (to: string | null, key: string) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(key);
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(null);
      const number = e.dataTransfer.getData("text/plain");
      if (number) move(number, to);
    },
  });
  const pace = teamPace(s);
  const shownStatuses = Array.from(
    new Set(s.rooms.filter((r) => active(r) || (r.attendant && !r.block)).map((r) => displayStatus(r, s.settings))),
  );
  const legendOrder: RoomStatus[] = ["DIRTY", "CLEANING", "AWAITING_INSPECTION", "READY", "OCCUPIED", "DND"];
  const legend = legendOrder.filter((st) => shownStatuses.includes(st));
  const chip = (r: Room) => {
    const st = displayStatus(r, s.settings);
    const StIcon = statusMeta[st].icon;
    return (
      <button
        type="button"
        key={r.number}
        draggable
        onDragStart={(e) => e.dataTransfer.setData("text/plain", r.number)}
        onClick={() => setSelected((cur) => (cur === r.number ? null : r.number))}
        onDoubleClick={() => openRoom(r.number)}
        className={cn("assign-chip", statusClass[st], selected === r.number && "assign-chip-selected", r.hk === "CLEAN" || r.hk === "INSPECTED" ? "assign-chip-done" : "")}
        title={`Room ${r.number} · ${r.type} · ${statusMeta[st].label} · about ${stdMinutes(r)} min — drag to move, double-click for details`}
        aria-label={`Room ${r.number}, ${statusMeta[st].label}${r.queue ? ", guest waiting" : r.vip ? ", VIP" : ""}`}
      >
        <StIcon aria-hidden="true" className="assign-chip-status" />
        <bdi>{r.number}</bdi>
        {r.queue ? <Zap aria-hidden="true" /> : r.vip ? <span aria-hidden="true">👑</span> : null}
      </button>
    );
  };
  const selectedRoom = selected ? s.rooms.find((r) => r.number === selected) : undefined;
  return (
    <>
      <div className="page-actions-row">
        {s.published ? (
          <span className="publish-state publish-done" role="status">
            <CheckCircle2 aria-hidden="true" /> Published · attendants see their lists
          </span>
        ) : (
          <>
            <span className="publish-state publish-pending" role="status">
              <AlertTriangle aria-hidden="true" /> Changes not published · attendants still see the old lists
            </span>
            <div className="toolbar-actions">
              <Button variant="hmsPrimary" size="hmsLg" onClick={() => { hms.publishAssignments(actor); toast.success(`Assignments published · ${attendants.length} attendants notified`, { duration: 3000 }); }}>
                <Send aria-hidden="true" /> Publish changes
              </Button>
            </div>
          </>
        )}
      </div>
      <AutopilotPanel />
      <div className="assign-guide">
        <p className="hint-line">Drag a room onto a housekeeper, or click a room and then “Move here”. Double-click a room for details.</p>
        {legend.length ? (
          <ul className="board-legend assign-legend" aria-label="Room colours">
            {legend.map((st) => <li key={st}><StatusChip status={st} /></li>)}
          </ul>
        ) : null}
      </div>
      <div className={cn("assignment-layout", !unassigned.length && "assignment-layout-full")}>
        {unassigned.length ? (
          <Card asChild><section className={cn("content-panel assign-pool", over === "pool" && "drop-over")} {...dropProps(null, "pool")}>
            <div className="section-heading">
              <div><h2>Unassigned</h2><p>{unassigned.length} active {unassigned.length === 1 ? "room" : "rooms"} without an attendant.</p></div>
              {selectedRoom?.attendant ? <Button variant="hmsGhost" size="hmsSm" onClick={() => move(selectedRoom.number, null)}>Unassign {selectedRoom.number}</Button> : null}
            </div>
            <div className="assign-chip-grid">{unassigned.map(chip)}</div>
          </section></Card>
        ) : (
          <Card asChild><section className={cn("content-panel assign-pool-empty", over === "pool" && "drop-over")} {...dropProps(null, "pool")}>
            <span><CheckCircle2 aria-hidden="true" /> Every active room has a housekeeper</span>
            {selectedRoom?.attendant ? <Button variant="hmsGhost" size="hmsSm" onClick={() => move(selectedRoom.number, null)}>Unassign {selectedRoom.number}</Button> : <small>Drop a room here to unassign it</small>}
          </section></Card>
        )}
        <section className="assign-columns">
          {attendants.map((p) => {
            const rooms = s.rooms.filter((r) => r.attendant === p.id && active(r));
            const doneRooms = s.rooms.filter((r) => r.attendant === p.id && !active(r) && !r.block);
            const credits = rooms.reduce((sum, r) => sum + roomCredits(r), 0) + doneRooms.reduce((sum, r) => sum + roomCredits(r), 0);
            const pct = Math.round((credits / s.settings.targetCredits) * 100);
            const overTarget = credits > s.settings.targetCredits;
            const behindBy = pace.get(p.id)?.behindBy ?? 0;
            const behind = behindBy >= BEHIND_MIN;
            return (
              <Card asChild key={p.id}><article className={cn("assign-column", behind && "assign-behind", selected && "assign-target", over === p.id && "drop-over")} {...dropProps(p.id, p.id)}>
                <header>
                  <div className="staff-cell"><StaffAvatar staff={p} /><b>{p.name}</b></div>
                  <span className={cn("pace-pill", behind ? "pace-behind" : "pace-ok")}>
                    {behind ? <><AlertTriangle aria-hidden="true" /> {behindBy} min behind</> : <><CheckCircle2 aria-hidden="true" /> On track</>}
                  </span>
                </header>
                <p className="assign-load">
                  {rooms.length} {rooms.length === 1 ? "room" : "rooms"} left · {pct}% of a shift{doneRooms.length ? ` · ${doneRooms.length} done` : ""}
                </p>
                <div className={cn("credit-bar", behind && "credit-bar-behind")} role="img" aria-label={`${pct}% of a full shift`}><i style={{ inlineSize: `${Math.min(100, pct)}%` }} /></div>
                {overTarget ? <p className="warn-line"><AlertTriangle aria-hidden="true" /> More than one shift of work</p> : null}
                {rooms.length ? <div className="assign-chip-grid">{rooms.map(chip)}</div> : <p className="muted-line">List finished</p>}
                {selectedRoom && selectedRoom.attendant !== p.id ? (
                  <Button variant="hmsPrimary" size="hmsSm" className="move-here" onClick={() => move(selectedRoom.number, p.id)}>Move {selectedRoom.number} here</Button>
                ) : null}
              </article></Card>
            );
          })}
        </section>
      </div>
    </>
  );
}

/* ───────────────────────── Reports ───────────────────────── */

export function ReportsPage() {
  return (
    <DesktopShell title="Reports" eyebrow="Wednesday, 23 September">
      <ReportsContent />
    </DesktopShell>
  );
}

/* ───────────────────────── Front Desk panels (under the calendar) ───────────────────────── */

const REQUEST_STATE: Record<GuestRequest["status"], { label: string; icon: typeof Clock; className: string }> = {
  pending: { label: "Sent", icon: Clock, className: "req-pending" },
  acknowledged: { label: "On the way", icon: Footprints, className: "req-ack" },
  completed: { label: "Done", icon: CheckCircle2, className: "req-done" },
  cancelled: { label: "Cancelled", icon: X, className: "req-cancelled" },
};

/** Today's reception work under the booking calendar: guests waiting, requests to housekeeping, arrivals and minibar. */
export function ReceptionPanels() {
  const s = useHms();
  const { openRoom } = useDesktop();
  const actor = actorFor(s, "desktop");
  const [requestOpen, setRequestOpen] = useState(false);
  const now = demoNow(s);
  const queued = s.rooms.filter((r) => r.queue);
  const requests = s.requests
    .filter((q) => q.status !== "cancelled" && (q.status !== "completed" || (q.completedAt ?? 0) >= now - 120))
    // An open guest emergency always sits on top.
    .sort((a, b) => Number(b.type === "emergency" && b.status !== "completed") - Number(a.type === "emergency" && a.status !== "completed"));
  return (
    <>
      <div className="fd-below">
            <Card asChild padding="none"><section className="content-panel queue-panel">
              <div className="section-heading"><div><h2>Guests waiting</h2><p>{queued.length} guests in the lobby</p></div></div>
              <div className="reception-card-body" tabIndex={0} role="region" aria-label="Guests waiting list">
              {queued.length ? <div className="queue-list">
                {queued.map((r) => (
                  <Button variant="hmsGhost" type="button" key={r.number} onClick={() => openRoom(r.number)}>
                    <Zap aria-hidden="true" />
                    <div><strong>{r.queue?.guest}</strong><span>Room {r.number} · waiting {Math.max(0, now - (r.queue?.at ?? now))} min</span></div>
                    <StatusChip status={displayStatus(r, s.settings)} />
                  </Button>
                ))}
              </div> : <EmptyState title="No guests waiting" />}
              </div>
            </section></Card>
          <Card asChild padding="none"><section className="content-panel reception-requests">
            <div className="section-heading">
              <div><h2>Guest requests</h2><p>{requests.filter((q) => q.status !== "completed").length} active · {requests.filter((q) => q.status === "completed").length} completed</p></div>
              <Button variant="hmsPrimary" size="hmsMd" onClick={() => setRequestOpen(true)}><Send aria-hidden="true" /> New request</Button>
            </div>
            <div className="reception-card-body" tabIndex={0} role="region" aria-label="Housekeeping requests list">
            {requests.length === 0 ? (
              <EmptyState title="No requests today" action="New request" onAction={() => setRequestOpen(true)} />
            ) : (
              <ul className="request-list">
                {requests.map((q) => {
                  const emergency = q.type === "emergency";
                  const meta = emergency && q.status === "acknowledged" ? { label: "Security on the way", icon: ShieldAlert, className: "req-emergency" } : emergency && q.status === "pending" ? { label: "Emergency", icon: AlertTriangle, className: "req-emergency" } : REQUEST_STATE[q.status];
                  const Icon = meta.icon;
                  return (
                    <li key={q.id} className={cn(emergency && q.status !== "completed" && "request-emergency")}>
                      <Button variant="hmsGhost" type="button" className="request-room" aria-label={`Open room ${q.room}`} onClick={() => openRoom(q.room)}>{q.room}</Button>
                      <div>
                        <strong><ItemThumbs q={q} />{requestTitle(q)}{q.urgent && !emergency ? " · guest waiting" : ""}</strong>
                        {q.source === "guest" ? <QrSourceTag /> : null}
                        <span>{q.note ? `${q.note} · ` : ""}{emergency ? "Manager and security" : q.category === "front_office" ? "Front desk" : staffName(s, q.assignedTo)} · {fmtTime(q.requestedAt)}{!emergency && q.status !== "completed" && lateBy(q, now) ? ` · ${lateBy(q, now)} min late` : ""}</span>
                      </div>
                      <span className={cn("request-state", meta.className)}><Icon aria-hidden="true" /> {meta.label}</span>
                      {emergency && q.status === "pending" ? (
                        <Button variant="hmsPrimary" size="hmsSm" onClick={() => { hms.setRequestStatus(q.id, "acknowledged", actor); toast.success(`Security sent to Room ${q.room}`, { duration: 2000 }); }}>Send security</Button>
                      ) : emergency && q.status === "acknowledged" ? (
                        <Button variant="hmsPrimary" size="hmsSm" onClick={() => { hms.setRequestStatus(q.id, "completed", actor); toast.success(`Room ${q.room} emergency handled`, { duration: 2000 }); }}>Handled</Button>
                      ) : q.category === "front_office" && q.status !== "completed" && q.status !== "cancelled" ? (
                        <Button variant="hmsPrimary" size="hmsSm" onClick={() => { hms.setRequestStatus(q.id, "completed", actor); toast.success(`${requestTitle(q)} · Room ${q.room} done`, { duration: 2000 }); }}>Done</Button>
                      ) : q.status === "pending" ? (
                        <Button variant="hmsGhost" size="hmsSm" onClick={() => { hms.setRequestStatus(q.id, "cancelled", actor); toast.success("Request cancelled", { duration: 2000 }); }}>Cancel</Button>
                      ) : <span />}
                    </li>
                  );
                })}
              </ul>
            )}
            </div>
          </section></Card>
          <ArrivalsPanel onOpen={openRoom} />
          <MinibarChargesPanel onOpen={openRoom} />
      </div>
      <SendRequestDialog open={requestOpen} onOpenChange={setRequestOpen} />
    </>
  );
}

