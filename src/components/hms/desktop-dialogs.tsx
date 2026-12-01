import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Plus, Printer, Search, Trash2 } from "./msym";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { SearchField, SelectField, TextField } from "./fields";
import {
  fmtDuration,
  fmtTime,
  type GuestRequestType,
  guestRequestLabel,
  inspectionPoints,
  property,
  issueCategories,
  roleLabel,
  roomTypeInfo,
  type Role,
  type WorkOrder,
  zoneLabel,
  type Zone,
  wingLabel,
} from "@/lib/demo-data";
import {
  activeMinutes,
  actorFor,
  anomalyLabel,
  checklistProgress,
  displayStatus,
  type HmsState,
  hms,
  isReady,
  lastInspection,
  requestRecipient,
  roomCredits,
  staffName,
  useHms,
} from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { StatusChip } from "./status";
import { Card } from "@/components/ui/card";

/* ───────────── Guest request → housekeeping ───────────── */

const REQUEST_TYPES: GuestRequestType[] = ["towels", "amenities", "housekeeping", "late_checkout", "other"];

export function SendRequestDialog({ open, onOpenChange, defaultRoom }: { open: boolean; onOpenChange: (open: boolean) => void; defaultRoom?: string | undefined }) {
  const s = useHms();
  const rooms = s.rooms.filter((r) => !r.block);
  const [room, setRoom] = useState("");
  const [type, setType] = useState<GuestRequestType>("towels");
  const [note, setNote] = useState("");
  const [urgent, setUrgent] = useState(false);
  const selected = room || defaultRoom || rooms.find((r) => r.occupancy === "OCCUPIED")?.number || "";
  const to = selected ? requestRecipient(s, selected) : undefined;
  const close = () => {
    setRoom("");
    setType("towels");
    setNote("");
    setUrgent(false);
    onOpenChange(false);
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (type === "other" && !note.trim()) {
      toast.error("Say what the guest needs", { duration: 2500 });
      return;
    }
    hms.createRequest({ room: selected, type, note: note.trim(), urgent }, actorFor(s, "desktop"));
    toast.success(`Sent to ${to ? to.name : "housekeeping"} · Room ${selected}`, { duration: 3000 });
    close();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        <DialogHeader>
          <DialogTitle>Send a request to housekeeping</DialogTitle>
          <DialogDescription>It goes to the room attendant's phone. You'll see here when they're on it and when it's done.</DialogDescription>
        </DialogHeader>
        <form className="form-grid form-grid-2" onSubmit={submit}>
          <label>
            Room
            <SelectField
              value={selected}
              onChange={setRoom}
              options={rooms.map((r) => ({ value: r.number, label: r.number, hint: r.guest ? r.guest : r.occupancy === "OCCUPIED" ? "occupied" : undefined }))}
            />
          </label>
          <label>
            Request
            <SelectField value={type} onChange={(v) => setType(v as GuestRequestType)} options={REQUEST_TYPES.map((t) => ({ value: t, label: guestRequestLabel[t] }))} />
          </label>
          <label className="span-2">
            Note {type === "other" ? null : <span className="label-optional">optional</span>}
            <TextField autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === "late_checkout" ? "e.g. Leaves at 14:00" : "e.g. Two extra pillows"} />
          </label>
          <label className="span-2 request-urgent">
            <Switch checked={urgent} onCheckedChange={setUrgent} /> Guest is waiting for it now
          </label>
          <p className="muted-line span-2">Goes to <b>{to ? to.name : "housekeeping"}</b>{to ? ` · ${wingLabel(Number(selected[0]))}` : ""}</p>
          <DialogFooter className="span-2">
            <Button type="button" variant="hmsGhost" size="hmsMd" onClick={close}>Cancel</Button>
            <Button type="submit" variant="hmsPrimary" size="hmsMd" disabled={!selected}>Send request</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Queue guest ───────────── */

export function QueueGuestDialog({ open, onOpenChange, defaultRoom }: { open: boolean; onOpenChange: (open: boolean) => void; defaultRoom?: string }) {
  const s = useHms();
  const candidates = s.rooms.filter((r) => r.occupancy === "VACANT" && !r.block && !isReady(s, r) && !r.queue);
  const [room, setRoom] = useState(defaultRoom ?? "");
  const [guest, setGuest] = useState("");
  const selected = room || defaultRoom || candidates[0]?.number || "";
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!guest.trim()) {
      toast.error("Enter the guest name", { duration: 3000 });
      return;
    }
    hms.queueGuest(selected, guest.trim(), actorFor(s, "desktop"));
    toast.success(`${guest.trim()} queued for room ${selected} — attendant alerted`, { duration: 3500 });
    setGuest("");
    setRoom("");
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        <DialogHeader>
          <DialogTitle>Queue a waiting guest</DialogTitle>
          <DialogDescription>The room jumps to #1 on the attendant's list with a {s.settings.queueSlaMin}-min SLA. The AI photo inspection releases it the moment it's clean.</DialogDescription>
        </DialogHeader>
        <form className="form-grid" onSubmit={submit}>
          <label>
            Guest name
            <TextField autoFocus value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="e.g. Mr. Adam Fouad" />
          </label>
          <label>
            Room (vacant, not ready)
            <SelectField
              value={selected}
              onChange={setRoom}
              options={candidates.map((r) => ({ value: r.number, label: `${r.number} · ${r.type}`, hint: displayStatus(r, s.settings).replace(/_/g, " ").toLowerCase() }))}
            />
          </label>
          <DialogFooter>
            <Button type="button" variant="hmsGhost" size="hmsMd" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="hmsPrimary" size="hmsMd" disabled={!selected}>Queue guest</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Staff day view ───────────── */

export function StaffDayDialog({ staffId, onClose, onOpenRoom }: { staffId: string | null; onClose: () => void; onOpenRoom: (n: string) => void }) {
  const s = useHms();
  const person = s.staff.find((p) => p.id === staffId);
  const rooms = s.rooms.filter((r) => r.attendant === staffId);
  const done = rooms.filter((r) => r.hk === "CLEAN" || r.hk === "INSPECTED");
  const inspections = rooms.flatMap((r) => r.inspections);
  const aiAvg = inspections.length ? Math.round(inspections.reduce((sum, i) => sum + i.score, 0) / inspections.length) : null;
  const avg = done.length ? Math.round(done.reduce((sum, r) => sum + (activeMinutes(s, r) ?? 0), 0) / done.length) : null;
  return (
    <Dialog open={!!person} onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog hms-dialog-wide">
        {person ? (
          <>
            <DialogHeader>
              <DialogTitle>{person.name} · day view</DialogTitle>
              <DialogDescription>{roleLabel[person.role]} · every room, duration, skipped items, and AI inspection score.</DialogDescription>
            </DialogHeader>
            <div className="mini-kpis">
              <Card asChild variant="inset" padding="sm"><div><strong>{done.length}/{rooms.length}</strong><span>Rooms done</span></div></Card>
              <Card asChild variant="inset" padding="sm"><div><strong>{rooms.reduce((sum, r) => sum + roomCredits(r), 0).toFixed(1)}</strong><span>Credits</span></div></Card>
              <Card asChild variant="inset" padding="sm"><div><strong>{avg === null ? "—" : `${avg}m`}</strong><span>Avg. clean</span></div></Card>
              <Card asChild variant="inset" padding="sm"><div><strong>{aiAvg === null ? "—" : `${aiAvg}`}</strong><span>Avg AI score</span></div></Card>
              <Card asChild variant="inset" padding="sm"><div><strong>{rooms.filter((r) => r.anomalies.length).length}</strong><span>Signals</span></div></Card>
            </div>
            <div className="dialog-table">
              <div className="dt-row dt-head"><span>Room</span><span>Status</span><span>Start → finish</span><span>Duration</span><span>Checklist</span><span>AI inspection</span></div>
              {rooms.map((r) => {
                const p = checklistProgress(s, r);
                const ins = lastInspection(r);
                return (
                  <button type="button" className="dt-row" key={r.number} onClick={() => { onClose(); onOpenRoom(r.number); }}>
                    <span><b>{r.number}</b> {r.anomalies.length ? <AlertTriangle className="inline-warn" aria-label={r.anomalies.map((a) => anomalyLabel[a]).join(", ")} /> : null}</span>
                    <span><StatusChip status={displayStatus(r, s.settings)} compact /></span>
                    <span>{fmtTime(r.startedAt)} → {fmtTime(r.completedAt)}</span>
                    <span>{fmtDuration(activeMinutes(s, r))}</span>
                    <span>{p.done}/{p.total}{p.skipped ? ` · ${p.skipped} skipped` : ""}</span>
                    <span>{ins ? `${ins.result === "PASSED" ? "✔" : "✘"} ${ins.score}/100` : "—"}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Full event log ───────────── */

export function EventLogDialog({ open, onOpenChange, onOpenRoom }: { open: boolean; onOpenChange: (o: boolean) => void; onOpenRoom: (n: string) => void }) {
  const s = useHms();
  const [query, setQuery] = useState("");
  const events = useMemo(() => {
    const q = query.trim().toLowerCase();
    return s.events
      .slice()
      .reverse()
      .filter((e) => !q || e.text.toLowerCase().includes(q) || e.room?.includes(q) || staffName(s, e.actor).toLowerCase().includes(q));
  }, [s, query]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-platform="desktop" className="hms-dialog hms-dialog-wide">
        <DialogHeader>
          <DialogTitle>Audit log · today</DialogTitle>
          <DialogDescription>Append-only record of every action — who, what, when, which room.</DialogDescription>
        </DialogHeader>
        <SearchField className="dialog-search-field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by room, person, or action" aria-label="Filter the audit log" autoFocus />
        <ol className="audit-list audit-list-scroll">
          {events.map((e) => (
            <li key={e.id} className={cn(e.override && "audit-override")}>
              <time>{fmtTime(e.at)}</time>
              <div>
                <strong>{staffName(s, e.actor)}</strong>
                <span>{e.text}</span>
                {e.room ? (
                  <button type="button" className="link-btn" onClick={() => { onOpenChange(false); onOpenRoom(e.room as string); }}>
                    Room {e.room}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
          {events.length === 0 ? <li className="muted-line">No events match.</li> : null}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Reports ───────────── */

export type ReportKey = "status" | "performance" | "compliance" | "ai";

export function buildReport(s: HmsState, key: ReportKey): { title: string; columns: string[]; rows: (string | number)[][] } {
  if (key === "status") {
    return {
      title: "Daily Room Status",
      columns: ["Room", "Floor", "Type", "Status", "Ready", "Attendant", "Started", "Finished", "Duration (min)", "Inspected by", "AI score"],
      rows: s.rooms.map((r) => {
        const ins = lastInspection(r);
        return [r.number, r.floor, r.type, displayStatus(r, s.settings), isReady(s, r) ? "Yes" : "No", r.attendant ? staffName(s, r.attendant) : "", fmtTime(r.startedAt), fmtTime(r.completedAt), activeMinutes(s, r) ?? "", ins ? staffName(s, ins.by) : "", ins?.score ?? ""];
      }),
    };
  }
  if (key === "performance") {
    return {
      title: "Attendant Performance",
      columns: ["Attendant", "Assigned", "Done", "Credits", "Avg min", "AI inspections", "Pass rate", "Avg AI score", "Signals"],
      rows: s.staff
        .filter((p) => p.active !== false && p.role === "ATTENDANT")
        .map((p) => {
          const rooms = s.rooms.filter((r) => r.attendant === p.id);
          const done = rooms.filter((r) => r.hk === "CLEAN" || r.hk === "INSPECTED");
          const ins = rooms.flatMap((r) => r.inspections);
          const avg = done.length ? Math.round(done.reduce((a, r) => a + (activeMinutes(s, r) ?? 0), 0) / done.length) : "";
          return [p.name, rooms.length, done.length, rooms.reduce((a, r) => a + roomCredits(r), 0).toFixed(1), avg, ins.length, ins.length ? `${Math.round((ins.filter((i) => i.result === "PASSED").length / ins.length) * 100)}%` : "", ins.length ? Math.round(ins.reduce((a, i) => a + i.score, 0) / ins.length) : "", rooms.filter((r) => r.anomalies.length).length];
        }),
    };
  }
  if (key === "compliance") {
    const rows: (string | number)[][] = [];
    for (const tpl of ["departure", "stayover"] as const) {
      for (const it of s.templates[tpl]) {
        const relevant = s.rooms.filter((r) => (tpl === "stayover") === (r.taskType === "STAYOVER") && Object.keys(r.items).length);
        const done = relevant.filter((r) => r.items[it.id]?.status === "DONE").length;
        const skipped = relevant.filter((r) => r.items[it.id]?.status === "SKIPPED").length;
        const photos = relevant.filter((r) => r.items[it.id]?.photo).length;
        rows.push([tpl, zoneLabel[it.zone as Zone], it.label, it.mandatory ? "Yes" : "No", done, skipped, it.photo ? photos : "n/a"]);
      }
    }
    return { title: "Checklist Compliance", columns: ["Checklist", "Zone", "Item", "Required", "Done", "Skipped", "Photos"], rows };
  }
  return {
    title: "AI Inspections",
    columns: ["Room", "Time", "Inspected by", "Result", "AI score", "Points passed", "Photo by", "Attendant"],
    rows: s.rooms
      .flatMap((r) =>
        r.inspections.map((i) => [
          r.number,
          fmtTime(i.at),
          staffName(s, i.by),
          i.result === "PASSED" ? "Passed" : "Failed",
          i.score,
          `${inspectionPoints.length - i.failed.length}/${inspectionPoints.length}`,
          i.photoBy ? staffName(s, i.photoBy) : "",
          r.attendant ? staffName(s, r.attendant) : "",
        ]),
      )
      .sort((a, b) => String(a[1]).localeCompare(String(b[1]))),
  };
}

export function downloadCsv(report: { title: string; columns: string[]; rows: (string | number)[][] }) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [report.columns, ...report.rows].map((row) => row.map(esc).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${report.title.toLowerCase().replace(/\s+/g, "-")}-2026-09-23.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast.success(`${report.title} exported (${report.rows.length} rows)`, { duration: 3000 });
}

export function ReportPreviewDialog({ reportKey, onClose }: { reportKey: ReportKey | null; onClose: () => void }) {
  const s = useHms();
  const report = reportKey ? buildReport(s, reportKey) : null;
  return (
    <Dialog open={!!report} onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog hms-dialog-xl report-print">
        {report ? (
          <>
            <DialogHeader>
              <DialogTitle>{report.title}</DialogTitle>
              <DialogDescription>{property.name} · {report.rows.length} rows</DialogDescription>
            </DialogHeader>
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>{report.columns.map((c) => <th key={c}>{c}</th>)}</tr>
                </thead>
                <tbody>
                  {report.rows.map((row, i) => (
                    <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
                  ))}
                  {report.rows.length === 0 ? <tr><td colSpan={report.columns.length}>No rows today.</td></tr> : null}
                </tbody>
              </table>
            </div>
            <DialogFooter>
              <Button variant="hmsGhost" size="hmsMd" onClick={() => window.print()}><Printer aria-hidden="true" /> Print / PDF</Button>
              <Button variant="hmsPrimary" size="hmsMd" onClick={() => downloadCsv(report)}><Download aria-hidden="true" /> Export CSV</Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
