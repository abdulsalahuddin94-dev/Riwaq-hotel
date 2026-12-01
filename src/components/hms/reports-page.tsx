import { useMemo, useRef, useState } from "react";
import { Download, Eye, FileSpreadsheet, ImageDown, Printer, Table2 } from "./msym";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectField } from "./fields";
import { wingLabel, fmtTime, guestRequestLabel, property, type Room, type RoomStatus, statusMeta } from "@/lib/demo-data";
import { extrasTotal, itemById, itemImage, lateBy, slaFor } from "@/lib/guest-services";
import { activeMinutes, demoNow, displayStatus, type HmsState, stdMinutes, useHms } from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { buildReport, downloadCsv, type ReportKey, ReportPreviewDialog } from "./desktop-dialogs";
import { EmptyState } from "./demo-states";
import { Card } from "@/components/ui/card";

/* Chart colors are hex (not CSS vars) so PNG export renders them. */
const C = {
  data: "#3f6b4f", // single data hue
  dataSoft: "#3f6b4f1a",
  gray: "#d6cbb8", // de-emphasis
  ink: "#2b1f17",
  muted: "#7a6a5a",
  grid: "#efe8dc",
  target: "#7a5a2f", // brass-700, reference lines
};
const STATUS_HEX: Record<string, string> = {
  Ready: "#3f7f55",
  "AI check": "#3e6a8a",
  Cleaning: "#d08a3a",
  Dirty: "#b5452a",
  Occupied: "#a99a86",
  DND: "#6d3f7a",
  Blocked: "#4a3f37",
};
const AXIS = { fontSize: 12, fill: C.muted };

/* ───────────── Data derivation ───────────── */

function frac(x: number) {
  return x - Math.floor(x);
}

/** Deterministic demo history for the sparklines: the last 7 days at the same time of day, so comparisons with today are like-for-like. */
function history(floor: string, today: { cleaned: number; avgMin: number; ready: number }) {
  const share = floor === "all" ? 1 : 0.2;
  const salt = floor === "all" ? 0 : Number(floor) * 13;
  const base = Date.UTC(2026, 8, 23);
  const out: { day: string; cleaned: number; avgMin: number; ready: number }[] = [];
  for (let i = 6; i >= 1; i--) {
    const r1 = frac(Math.sin(i * 12.9898 + salt) * 43758.5453);
    const r2 = frac(Math.sin(i * 78.233 + salt) * 12345.6789);
    const weekend = [5, 6].includes(new Date(base - i * 86400000).getUTCDay()) ? 1.12 : 1;
    out.push({
      day: new Date(base - i * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
      cleaned: Math.round((44 + r1 * 12) * weekend * share),
      avgMin: Math.round((26 + r2 * 7) * 10) / 10,
      ready: Math.round((29 + r1 * 10) * share),
    });
  }
  out.push({ day: "Today", ...today });
  return out;
}

/** Guest requests (room QR page and front desk) for the selected rooms: what was asked, how fast it arrived, what was billed. */
function guestStats(s: HmsState, numbers: Set<string>, rooms: Room[], now: number) {
  const reqs = s.requests.filter((q) => numbers.has(q.room) && q.status !== "cancelled" && q.requestedAt >= 0);
  const done = reqs.filter((q) => q.status === "completed" && q.completedAt !== undefined);
  const onTime = done.filter((q) => (q.completedAt ?? 0) - q.requestedAt <= slaFor(q)).length;
  const avgMin = done.length ? Math.round(done.reduce((n, q) => n + ((q.completedAt ?? 0) - q.requestedAt), 0) / done.length) : 0;
  const byItem = new Map<string, { id: string; label: string; qty: number; requests: number; img: string | undefined }>();
  for (const q of reqs) {
    const lines = q.items?.length ? q.items : [{ itemId: q.type, qty: 1 }];
    for (const l of lines) {
      const item = itemById(l.itemId);
      const cur = byItem.get(l.itemId) ?? { id: l.itemId, label: item?.name ?? guestRequestLabel[q.type], qty: 0, requests: 0, img: itemImage(l.itemId) };
      cur.qty += l.qty;
      cur.requests += 1;
      byItem.set(l.itemId, cur);
    }
  }
  return {
    total: reqs.length,
    open: reqs.filter((q) => q.status !== "completed").length,
    late: reqs.filter((q) => lateBy(q, now) > 0).length,
    done: done.length,
    onTimePct: done.length ? Math.round((onTime / done.length) * 100) : 0,
    avgMin,
    billed: rooms.reduce((n, r) => n + extrasTotal(r.extras), 0),
    items: [...byItem.values()].sort((a, b) => b.qty - a.qty),
  };
}

function derive(s: HmsState, floor: string) {
  const rooms = floor === "all" ? s.rooms : s.rooms.filter((r) => String(r.floor) === floor);
  const numbers = new Set(rooms.map((r) => r.number));
  const now = demoNow(s);
  const statusOf = (r: Room) => displayStatus(r, s.settings);

  const groups: [string, RoomStatus[]][] = [
    ["Ready", ["READY"]],
    ["AI check", ["AWAITING_INSPECTION"]],
    ["Cleaning", ["CLEANING"]],
    ["Dirty", ["DIRTY"]],
    ["Occupied", ["OCCUPIED"]],
    ["DND", ["DND"]],
    ["Blocked", ["BLOCKED_OOO", "BLOCKED_OOS"]],
  ];
  const statusRows = groups.map(([label, sts]) => {
    const count = rooms.filter((r) => sts.includes(statusOf(r))).length;
    return { label, count, pct: rooms.length ? Math.round((count / rooms.length) * 100) : 0, icon: statusMeta[sts[0] as RoomStatus].icon };
  });

  const completed = rooms.filter((r) => r.completedAt !== undefined && r.startedAt !== undefined);
  const firstHour = 7;
  const cleanHours = s.events.filter((e) => e.type === "CLEAN_COMPLETED").map((e) => Math.floor(e.at / 60));
  // Stop at the latest hour with activity (plus one) so an idle demo clock doesn't pad the chart with empty hours.
  const lastHour = Math.max(firstHour, Math.min(Math.floor(now / 60), Math.max(firstHour, ...cleanHours) + 1));
  const hourly = Array.from({ length: lastHour - firstHour + 1 }, (_, i) => {
    const h = firstHour + i;
    const count = s.events.filter((e) => e.type === "CLEAN_COMPLETED" && e.room && numbers.has(e.room) && Math.floor(e.at / 60) === h).length;
    return { hour: `${String(h).padStart(2, "0")}:00`, count };
  });

  const housekeepers = s.staff
    .filter((p) => p.active !== false && p.role === "ATTENDANT")
    .map((p) => {
      const mine = completed.filter((r) => r.attendant === p.id);
      const avg = mine.length ? mine.reduce((a, r) => a + (activeMinutes(s, r) ?? 0), 0) / mine.length : 0;
      const std = mine.length ? mine.reduce((a, r) => a + stdMinutes(r), 0) / mine.length : 30;
      return { name: p.name.split(" ")[0] as string, full: p.name, rooms: mine.length, avg: Math.round(avg * 10) / 10, std: Math.round(std) };
    })
    .filter((a) => a.rooms > 0)
    .sort((a, b) => b.avg - a.avg);
  const stdAvg = housekeepers.length ? Math.round(housekeepers.reduce((a, x) => a + x.std, 0) / housekeepers.length) : 30;

  const avgToday = completed.length ? Math.round((completed.reduce((a, r) => a + (activeMinutes(s, r) ?? 0), 0) / completed.length) * 10) / 10 : 0;
  const readyNow = statusRows[0]?.count ?? 0;
  const trend = history(floor, { cleaned: completed.length, avgMin: avgToday, ready: readyNow });
  const guest = guestStats(s, numbers, rooms, now);

  return { rooms, statusRows, hourly, housekeepers, stdAvg, avgToday, readyNow, trend, completed, guest, now };
}

/* ───────────── Export helpers ───────────── */

async function downloadPng(card: HTMLElement | null, title: string) {
  const svg = card?.querySelector("svg.recharts-surface") as SVGSVGElement | null;
  if (!svg) {
    toast.error("Nothing to export yet", { duration: 2500 });
    return;
  }
  const rect = svg.getBoundingClientRect();
  const width = Number(svg.getAttribute("width")) || rect.width;
  const height = Number(svg.getAttribute("height")) || rect.height;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("font-family", "Inter, -apple-system, Segoe UI, sans-serif");
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
  await img.decode();
  const scale = 2;
  const pad = 24;
  const head = 44;
  const canvas = document.createElement("canvas");
  canvas.width = (width + pad * 2) * scale;
  canvas.height = (height + pad * 2 + head) * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width + pad * 2, height + pad * 2 + head);
  ctx.fillStyle = C.ink;
  ctx.font = "600 16px Inter, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(title, pad, pad + 14);
  ctx.fillStyle = C.muted;
  ctx.font = "12px Inter, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(`${property.name} Hotel · Powered by Riwaq Systems`, pad, pad + 32);
  ctx.drawImage(img, pad, pad + head, width, height);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${title} saved as PNG`, { duration: 2500 });
  }, "image/png");
}

/* ───────────── Building blocks ───────────── */

type TableData = { columns: string[]; rows: (string | number)[][] };

function ChartCard({ title, insight, table, className, children, empty }: { title: string; insight: string; table: TableData; className?: string; children: React.ReactNode; empty?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [showTable, setShowTable] = useState(false);
  return (
    <Card asChild><section className={cn("chart-card", className)} ref={ref} aria-label={title}>
      <header className="chart-card-head">
        <div>
          <h2>{title}</h2>
          <p>{insight}</p>
        </div>
        <div className="chart-actions">
          <button type="button" className={cn("chart-icon-btn", showTable && "on")} onClick={() => setShowTable((v) => !v)} aria-pressed={showTable} title="Table view">
            <Table2 aria-hidden="true" />
            <span className="sr-only">Table view</span>
          </button>
          <button type="button" className="chart-icon-btn" onClick={() => void downloadPng(ref.current, title)} title="Download PNG" disabled={empty || showTable}>
            <ImageDown aria-hidden="true" />
            <span className="sr-only">Download PNG</span>
          </button>
          <button type="button" className="chart-icon-btn" onClick={() => downloadCsv({ title, ...table })} title="Download CSV">
            <FileSpreadsheet aria-hidden="true" />
            <span className="sr-only">Download CSV</span>
          </button>
        </div>
      </header>
      {showTable ? (
        <div className="chart-table-wrap">
          <table className="report-table">
            <thead>
              <tr>{table.columns.map((c) => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : empty ? (
        <EmptyState title="No data for this selection yet" />
      ) : (
        <div className="chart-body">{children}</div>
      )}
    </section></Card>
  );
}

function ChartTip({ active, payload, label, unit = "", name }: { active?: boolean; payload?: { value: number; payload: Record<string, unknown> }[]; label?: string; unit?: string; name: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="chart-tip">
      <strong>
        {p?.value}
        {unit}
      </strong>
      <span>
        {name} · {String(p?.payload?.["full"] ?? p?.payload?.["label"] ?? label ?? "")}
      </span>
    </div>
  );
}

function Spark({ data, k }: { data: Record<string, number | string>[]; k: string }) {
  return (
    <ResponsiveContainer width="100%" height={36}>
      <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <Line type="monotone" dataKey={k} stroke={C.gray} strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line
          type="monotone"
          dataKey={k}
          stroke="transparent"
          isAnimationActive={false}
          dot={(props: { cx?: number; cy?: number; index?: number }) =>
            props.index === data.length - 1 ? <circle key="last" cx={props.cx} cy={props.cy} r={4} fill={C.data} stroke="#fff" strokeWidth={2} /> : <g key={props.index} />
          }
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function StatTile({ label, value, delta, goodWhenUp, trend, k }: { label: string; value: string; delta?: number | undefined; goodWhenUp: boolean; trend: Record<string, number | string>[]; k: string }) {
  const good = delta === undefined || delta === 0 ? null : (delta > 0) === goodWhenUp;
  return (
    <article className="stat-tile">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {delta !== undefined ? (
        <span className={cn("stat-delta", good === true && "good", good === false && "bad")}>
          {delta > 0 ? "▲" : delta < 0 ? "▼" : "•"} {Math.abs(delta)}
          {k === "avgMin" ? " min" : ""} vs same time yesterday
        </span>
      ) : null}
      <Spark data={trend} k={k} />
    </article>
  );
}

/* ───────────── Page ───────────── */

/**
 * Simplified on purpose (owner, 2026-12-01): four numbers and four charts a manager reads in a minute.
 * Dropped: the AI pass-rate trend (the AI check passes on the happy path, so it was flat), rooms cleaned
 * over N days, the most-skipped checklist items, AI score by housekeeper and the period switch.
 * Added: guest requests from the room QR page and the front desk.
 */
export function ReportsContent() {
  const s = useHms();
  const [floor, setFloor] = useState("all");
  const [preview, setPreview] = useState<ReportKey | null>(null);
  const d = useMemo(() => derive(s, floor), [s, floor]);
  const y = d.trend[d.trend.length - 2];
  const delta = (k: "cleaned" | "avgMin" | "ready", cur: number) => (y ? Math.round((cur - (y[k] as number)) * 10) / 10 : undefined);
  const scope = floor === "all" ? "all wings" : wingLabel(Number(floor));
  const slowest = d.housekeepers[0];
  const fastest = d.housekeepers[d.housekeepers.length - 1];
  const peak = d.hourly.reduce((m, h) => (h.count > m.count ? h : m), d.hourly[0] ?? { hour: "—", count: 0 });
  const g = d.guest;
  const topItem = g.items[0];

  return (
    <div className="reports-v2">
      <div className="report-filters" role="group" aria-label="Report filters">
        <SelectField
          className="report-select-field"
          aria-label="Wing"
          value={floor}
          onChange={setFloor}
          options={[{ value: "all", label: "All wings" }, ...[1, 2, 3, 4, 5].map((f) => ({ value: String(f), label: wingLabel(f) }))]}
        />
        <span className="report-note">Live, as of {fmtTime(d.now)} · compared with yesterday at the same time</span>
        <Button variant="hmsGhost" size="hmsMd" className="ms-auto" onClick={() => window.print()}>
          <Printer aria-hidden="true" /> Print / PDF
        </Button>
      </div>

      <Card asChild padding="none"><section className="stat-row stat-row-4" aria-label="Key figures">
        <StatTile label="Ready for check-in" value={`${d.readyNow}`} delta={delta("ready", d.readyNow)} goodWhenUp trend={d.trend} k="ready" />
        <StatTile label="Rooms cleaned today" value={`${d.completed.length}`} delta={delta("cleaned", d.completed.length)} goodWhenUp trend={d.trend} k="cleaned" />
        <StatTile label="Avg. clean time" value={`${d.avgToday} min`} delta={delta("avgMin", d.avgToday)} goodWhenUp={false} trend={d.trend} k="avgMin" />
        <article className="stat-tile stat-tile-plain">
          <span className="stat-label">Guest requests on time</span>
          <strong className="stat-value">{g.done ? `${g.onTimePct}%` : "—"}</strong>
          <span className="stat-delta">
            {g.total} today · {g.open} open{g.late ? ` · ${g.late} late` : ""}
          </span>
          <div className="meter" role="img" aria-label={`${g.onTimePct}% of delivered requests on time`}>
            <i style={{ inlineSize: `${g.onTimePct}%` }} />
          </div>
        </article>
      </section></Card>

      <div className="report-grid">
        <ChartCard
          className="span-5"
          title="Room status now"
          insight={`${d.statusRows[0]?.count ?? 0} of ${d.rooms.length} rooms in ${scope} are ready · ${d.statusRows[3]?.count ?? 0} still dirty`}
          table={{ columns: ["Status", "Rooms", "Share"], rows: d.statusRows.map((r) => [r.label, r.count, `${r.pct}%`]) }}
        >
          <ul className="status-bars">
            {d.statusRows.map((r) => {
              const Icon = r.icon;
              const max = Math.max(...d.statusRows.map((x) => x.count), 1);
              return (
                <li key={r.label}>
                  <span className="sb-label"><Icon aria-hidden="true" style={{ color: STATUS_HEX[r.label] }} />{r.label}</span>
                  <span className="sb-track"><i style={{ inlineSize: `${(r.count / max) * 100}%`, background: STATUS_HEX[r.label] }} /></span>
                  <span className="sb-value">{r.count}<small>{r.pct}%</small></span>
                </li>
              );
            })}
          </ul>
          {/* Hidden recharts twin so the PNG export has an SVG to render */}
          <div className="sr-only" aria-hidden="true">
            <BarChart width={420} height={240} data={d.statusRows} layout="vertical" margin={{ left: 20, right: 40 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="label" tick={AXIS} axisLine={false} tickLine={false} width={80} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
                {d.statusRows.map((r) => <Cell key={r.label} fill={STATUS_HEX[r.label]} />)}
                <LabelList dataKey="count" position="right" fill={C.ink} fontSize={12} />
              </Bar>
            </BarChart>
          </div>
        </ChartCard>

        <ChartCard
          className="span-7"
          title="Rooms cleaned per hour"
          insight={peak && peak.count ? `Busiest at ${peak.hour} with ${peak.count} rooms` : "No rooms marked clean yet today"}
          table={{ columns: ["Hour", "Rooms cleaned"], rows: d.hourly.map((h) => [h.hour, h.count]) }}
          empty={!d.hourly.some((h) => h.count)}
        >
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={d.hourly} margin={{ top: 20, right: 8, bottom: 0, left: -18 }}>
              <CartesianGrid vertical={false} stroke={C.grid} />
              <XAxis dataKey="hour" tick={AXIS} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: C.dataSoft }} content={<ChartTip name="Rooms cleaned" />} />
              <Bar isAnimationActive={false} dataKey="count" fill={C.data} radius={[4, 4, 0, 0]} maxBarSize={24}>
                {d.hourly.map((h) => <Cell key={h.hour} fill={h.hour === peak?.hour ? C.data : C.gray} />)}
                <LabelList dataKey="count" position="top" fill={C.ink} fontSize={11} formatter={(v: number) => (v ? v : "")} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          className="span-6"
          title="Clean time by housekeeper"
          insight={slowest && fastest ? `${fastest.name} fastest (${fastest.avg} min) · ${slowest.name} slowest (${slowest.avg} min) · standard ${d.stdAvg} min` : "No completed rooms yet"}
          table={{ columns: ["Housekeeper", "Rooms done", "Avg min", "Standard min"], rows: d.housekeepers.map((a) => [a.full, a.rooms, a.avg, a.std]) }}
          empty={!d.housekeepers.length}
        >
          <ResponsiveContainer width="100%" height={Math.max(200, d.housekeepers.length * 34 + 30)}>
            <BarChart data={d.housekeepers} layout="vertical" margin={{ top: 8, right: 44, bottom: 0, left: 4 }}>
              <CartesianGrid horizontal={false} stroke={C.grid} />
              <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} unit="m" />
              <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: C.ink }} axisLine={false} tickLine={false} width={64} />
              <Tooltip cursor={{ fill: C.dataSoft }} content={<ChartTip name="Avg clean time" unit=" min" />} />
              <ReferenceLine x={d.stdAvg} stroke={C.target} strokeWidth={1.5} label={{ value: `Std ${d.stdAvg}m`, position: "top", fill: C.target, fontSize: 11 }} />
              <Bar isAnimationActive={false} dataKey="avg" fill={C.data} radius={[0, 4, 4, 0]} maxBarSize={20}>
                <LabelList dataKey="avg" position="right" fill={C.ink} fontSize={11} formatter={(v: number) => `${v}m`} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          className="span-6"
          title="What guests asked for today"
          insight={
            topItem
              ? `${topItem.label} most asked (${topItem.qty}) · ${g.avgMin ? `delivered in ${g.avgMin} min on average` : "none delivered yet"} · QAR ${g.billed} on room bills`
              : "No guest requests yet today"
          }
          table={{ columns: ["Item", "How many", "Requests"], rows: g.items.map((x) => [x.label, x.qty, x.requests]) }}
          empty={!g.items.length}
        >
          <ul className="guest-ask-list">
            {g.items.slice(0, 6).map((x) => {
              const max = Math.max(...g.items.map((i) => i.qty), 1);
              return (
                <li key={x.id}>
                  {x.img ? <img src={x.img} alt="" /> : <span className="guest-ask-noimg" />}
                  <span className="sb-label">{x.label}</span>
                  <span className="sb-track"><i style={{ inlineSize: `${(x.qty / max) * 100}%`, background: C.data }} /></span>
                  <span className="sb-value">{x.qty}</span>
                </li>
              );
            })}
          </ul>
          <div className="sr-only" aria-hidden="true">
            <BarChart width={420} height={240} data={g.items.slice(0, 6)} layout="vertical" margin={{ left: 20, right: 40 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="label" tick={AXIS} axisLine={false} tickLine={false} width={140} />
              <Bar dataKey="qty" fill={C.data} radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
                <LabelList dataKey="qty" position="right" fill={C.ink} fontSize={12} />
              </Bar>
            </BarChart>
          </div>
        </ChartCard>

        <Card asChild><section className="chart-card span-12 export-card" aria-label="Download the data">
          <header className="chart-card-head">
            <div>
              <h2>Download the data</h2>
              <p>Every row behind these charts, as a spreadsheet.</p>
            </div>
          </header>
          <ul className="export-list export-list-row">
            {([
              ["status", "Rooms today", "Status, housekeeper, clean time"],
              ["performance", "Housekeepers", "Rooms, average time, guest requests"],
              ["requests", "Guest requests", "Items, who brought them, on time, billed"],
            ] as [ReportKey, string, string][]).map(([key, title, copy]) => (
              <li key={key}>
                <div>
                  <strong>{title}</strong>
                  <span>{copy} · {buildReport(s, key).rows.length} rows</span>
                </div>
                <Button variant="hmsGhost" size="hmsSm" onClick={() => setPreview(key)}><Eye aria-hidden="true" /> Preview</Button>
                <Button variant="hmsSecondary" size="hmsSm" onClick={() => downloadCsv(buildReport(s, key))}><Download aria-hidden="true" /> CSV</Button>
              </li>
            ))}
          </ul>
        </section></Card>
      </div>
      <ReportPreviewDialog reportKey={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
