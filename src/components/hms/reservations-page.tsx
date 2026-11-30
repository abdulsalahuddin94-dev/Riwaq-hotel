import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CalendarDays, CheckCircle2, Clock, Crown, LogIn, Phone, Plus, Search, X } from "./msym";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  addDays,
  DEMO_DATE,
  FOLLOW_UP_GRACE_MIN,
  fmtDay,
  fmtTime,
  followUpLabel,
  type FollowUpOutcome,
  type Reservation,
  wingShort,
} from "@/lib/demo-data";
import {
  actorFor,
  displayStatus,
  hms,
  isReady,
  needsFollowUp,
  staffName,
  useHms,
} from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { EmptyState } from "./demo-states";
import { DesktopShell, useDesktop } from "./desktop-shell";
import { StatusChip } from "./status";
import { BookingLayer, bookingUi } from "./booking-dialogs";

type Tab = "today" | "followup" | "upcoming" | "closed";
/** The list shows the coming week; the Front Desk calendar shows everything after. */
const UPCOMING_END = addDays(DEMO_DATE, 7);

export function ReservationsPage() {
  return (
    <DesktopShell title="Reservations" eyebrow="Bookings taken by phone, email or at the desk">
      <ReservationsContent />
    </DesktopShell>
  );
}

const STATE: Record<
  Reservation["status"],
  { label: string; icon: typeof Clock; className: string }
> = {
  expected: { label: "Expected", icon: Clock, className: "req-ack" },
  checked_in: { label: "Checked in", icon: CheckCircle2, className: "req-done" },
  checked_out: { label: "Checked out", icon: CheckCircle2, className: "req-done" },
  no_show: { label: "No-show", icon: X, className: "req-cancelled" },
  cancelled: { label: "Cancelled", icon: X, className: "req-cancelled" },
};

function ReservationsContent() {
  const s = useHms();
  const { openRoom } = useDesktop();
  const actor = actorFor(s, "desktop");
  const followUps = s.reservations.filter((r) => needsFollowUp(s, r));
  const [tab, setTab] = useState<Tab>(followUps.length ? "followup" : "today");
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const [followId, setFollowId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const byTab = (r: Reservation) => {
    if (tab === "followup") return needsFollowUp(s, r);
    if (tab === "today") return r.arrivalDate === DEMO_DATE && r.status !== "cancelled";
    if (tab === "upcoming") return r.arrivalDate > DEMO_DATE && r.arrivalDate <= UPCOMING_END && r.status === "expected";
    return r.status !== "expected" && r.status !== "checked_out" && !(r.status === "checked_in" && r.arrivalDate < DEMO_DATE);
  };
  const list = s.reservations
    .filter(byTab)
    .filter(
      (r) =>
        !q ||
        r.guestName.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.phone.replace(/\s/g, "").includes(q.replace(/\s/g, "")),
    )
    .sort(
      (a, b) =>
        a.arrivalDate.localeCompare(b.arrivalDate) ||
        a.expectedCheckIn.localeCompare(b.expectedCheckIn),
    );
  const counts: Record<Tab, number> = {
    followup: followUps.length,
    today: s.reservations.filter((r) => r.arrivalDate === DEMO_DATE && r.status !== "cancelled")
      .length,
    upcoming: s.reservations.filter((r) => r.arrivalDate > DEMO_DATE && r.arrivalDate <= UPCOMING_END && r.status === "expected")
      .length,
    closed: s.reservations.filter((r) => r.status !== "expected" && r.status !== "checked_out" && !(r.status === "checked_in" && r.arrivalDate < DEMO_DATE)).length,
  };

  /** Vacant, sellable rooms of the booked type that aren't already promised to another arrival. */
  const roomsFor = (res: Reservation) =>
    s.rooms.filter(
      (r) =>
        r.type === res.roomType &&
        r.occupancy === "VACANT" &&
        !r.block &&
        (!r.arrival || r.number === res.roomId) &&
        !r.queue,
    );

  return (
    <>
      <section className="content-panel">
        <div className="section-heading">
          <div>
            <h2>Bookings</h2>
            <p>
              Guests not here {FOLLOW_UP_GRACE_MIN} min after their expected time move to{" "}
              <b>Follow up</b>, and the bell reminds you to call them.
            </p>
          </div>
          <div className="toolbar-actions">
            <label className="room-search users-search">
              <Search aria-hidden="true" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, code or phone"
                aria-label="Search bookings"
              />
            </label>
            <Button variant="hmsSecondary" size="hmsMd" onClick={() => bookingUi.open({ kind: "availability" })}>
              <CalendarDays aria-hidden="true" /> Check availability
            </Button>
            <Button variant="hmsPrimary" size="hmsMd" onClick={() => bookingUi.open({ kind: "new", prefill: { source: "Phone" } })}>
              <Plus aria-hidden="true" /> New booking
            </Button>
          </div>
        </div>
        <div className="res-summary" role="radiogroup" aria-label="Show bookings">
          {(["followup", "today", "upcoming", "closed"] as Tab[]).map((k) => {
            const meta = {
              followup: { label: "Follow up", hint: "Not arrived, call them", icon: Phone },
              today: { label: "Arriving today", hint: "Expected at the desk", icon: CalendarDays },
              upcoming: { label: "Next 7 days", hint: "Later dates on the calendar", icon: Clock },
              closed: { label: "Checked in & closed", hint: "Today, or cancelled", icon: CheckCircle2 },
            }[k];
            const I = meta.icon;
            return (
              <button
                type="button"
                role="radio"
                aria-checked={tab === k}
                key={k}
                className={cn(
                  "res-summary-item",
                  tab === k && "res-summary-on",
                  k === "followup" && counts.followup > 0 && "res-summary-alert",
                )}
                onClick={() => setTab(k)}
              >
                <span className="res-summary-icon">
                  <I aria-hidden="true" />
                </span>
                <span className="res-summary-text">
                  <strong>{counts[k]}</strong>
                  <span>{meta.label}</span>
                  <small>{meta.hint}</small>
                </span>
              </button>
            );
          })}
        </div>
        {list.length === 0 ? (
          <EmptyState
            title={
              tab === "followup"
                ? "Every guest due so far has arrived or been called"
                : "No bookings here"
            }
            action="New booking"
            onAction={() => bookingUi.open({ kind: "new", prefill: { source: "Phone" } })}
          />
        ) : (
          <div className="res-timeline">
            {groupByHour(list).map((g) => (
              <section key={g.key} className="res-hour" aria-label={g.label}>
                <header className="res-hour-head">
                  <span className="res-hour-time">{g.hour}</span>
                  <span className="res-hour-day">{g.day}</span>
                  <span className="res-hour-count">
                    {g.items.length} booking{g.items.length > 1 ? "s" : ""}
                  </span>
                </header>
                <ul className="res-list">
            {g.items.map((res) => {
              const late = needsFollowUp(s, res);
              const meta = late
                ? { label: "Not arrived", icon: Phone, className: "req-pending" }
                : STATE[res.status];
              const Icon = meta.icon;
              const room = res.roomId ? s.rooms.find((r) => r.number === res.roomId) : undefined;
              const last = res.followUps[res.followUps.length - 1];
              const canAssign = res.status === "expected" && res.arrivalDate <= DEMO_DATE;
              return (
                <li key={res.id} className={cn("res-row", late && "res-row-late")}>
                  <div className="res-when">
                    <strong>
                      {res.arrivalDate === DEMO_DATE ? "Today" : fmtDay(res.arrivalDate)}
                    </strong>
                    <span>{res.expectedCheckIn}</span>
                  </div>
                  <div className="res-guest">
                    <strong>
                      {res.guestName}
                      {res.vip ? (
                        <span className="res-vip">
                          <Crown aria-hidden="true" /> VIP
                        </span>
                      ) : null}
                    </strong>
                    <span>
                      <bdi dir="ltr">{res.phone}</bdi> · {res.code} · {res.roomType} · {res.guests}{" "}
                      guest{res.guests > 1 ? "s" : ""} · {res.nights} night
                      {res.nights > 1 ? "s" : ""} (out{" "}
                      {fmtDay(addDays(res.arrivalDate, res.nights))})
                    </span>
                    {res.notes ? <span className="res-note">{res.notes}</span> : null}
                    {last ? (
                      <span className="res-note">
                        Last call {fmtTime(last.at)} by {staffName(s, last.by)} ·{" "}
                        {followUpLabel[last.outcome]}
                        {last.newTime ? ` · now ${last.newTime}` : ""}
                      </span>
                    ) : null}
                  </div>
                  <div className="res-room">
                    {canAssign ? (
                      <label className="inline-select">
                        <span className="sr-only">Room for {res.guestName}</span>
                        <select
                          value={res.roomId ?? ""}
                          onChange={(e) => {
                            hms.assignReservationRoom(res.id, e.target.value || null, actor);
                            if (e.target.value)
                              toast.success(`Room ${e.target.value} held for ${res.guestName}`, {
                                duration: 2500,
                              });
                          }}
                        >
                          <option value="">Assign room</option>
                          {roomsFor(res).map((r) => (
                            <option key={r.number} value={r.number}>
                              {r.number} · {wingShort(r.floor)} ·{" "}
                              {isReady(s, r) ? "ready" : "being prepared"}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : res.roomId ? (
                      <span>Room {res.roomId}</span>
                    ) : (
                      <span className="muted-line">
                        {res.arrivalDate > DEMO_DATE ? "Room on the day" : "—"}
                      </span>
                    )}
                    {room && res.status === "expected" ? (
                      <button
                        type="button"
                        className="link-btn res-room-status"
                        onClick={() => openRoom(room.number)}
                      >
                        <StatusChip status={displayStatus(room, s.settings)} />
                      </button>
                    ) : null}
                  </div>
                  <span className={cn("request-state", meta.className)}>
                    <Icon aria-hidden="true" /> {meta.label}
                  </span>
                  <div className="res-actions">
                    {res.status === "expected" &&
                    room &&
                    isReady(s, room) &&
                    res.arrivalDate <= DEMO_DATE ? (
                      <Button
                        variant="hmsPrimary"
                        size="hmsSm"
                        onClick={() => bookingUi.open({ kind: "checkin", id: res.id })}
                      >
                        <LogIn aria-hidden="true" /> Check in
                      </Button>
                    ) : null}
                    {res.status === "expected" ? (
                      <Button
                        variant={late ? "hmsSecondary" : "hmsGhost"}
                        size="hmsSm"
                        onClick={() => setFollowId(res.id)}
                      >
                        <Phone aria-hidden="true" /> {late ? "Follow up" : "Log call"}
                      </Button>
                    ) : null}
                    <Button
                      variant="hmsGhost"
                      size="hmsSm"
                      onClick={() => {
                        bookingUi.focus(res.id);
                        void navigate({ to: "/app/front-desk" });
                      }}
                    >
                      <CalendarDays aria-hidden="true" /> Calendar
                    </Button>
                  </div>
                </li>
              );
            })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>
      <BookingLayer />
      <FollowUpDialog id={followId} onClose={() => setFollowId(null)} />
    </>
  );
}

function groupByHour(list: Reservation[]) {
  const groups: { key: string; hour: string; day: string; label: string; items: Reservation[] }[] =
    [];
  for (const r of list) {
    const hour = `${r.expectedCheckIn.slice(0, 2)}:00`;
    const key = `${r.arrivalDate} ${hour}`;
    let g = groups.find((x) => x.key === key);
    if (!g) {
      const day = r.arrivalDate === DEMO_DATE ? "Today" : fmtDay(r.arrivalDate);
      g = { key, hour, day, label: `${day}, ${hour}`, items: [] };
      groups.push(g);
    }
    g.items.push(r);
  }
  return groups;
}

/* ───────────── New reservation ───────────── */

/* ───────────── Follow-up call ───────────── */

function FollowUpDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const s = useHms();
  const res = s.reservations.find((r) => r.id === id);
  return (
    <Dialog open={!!res} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        {res ? <FollowUpForm key={res.id} res={res} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function FollowUpForm({ res, onClose }: { res: Reservation; onClose: () => void }) {
  const s = useHms();
  const [outcome, setOutcome] = useState<FollowUpOutcome>("coming");
  const [newTime, setNewTime] = useState("");
  const [note, setNote] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (outcome === "coming" && !newTime) {
      toast.error("Add the new arrival time", { duration: 2500 });
      return;
    }
    hms.logFollowUp(
      res.id,
      {
        outcome,
        newTime: outcome === "coming" ? newTime : undefined,
        note: note.trim() || undefined,
      },
      actorFor(s, "desktop"),
    );
    toast.success(`${res.guestName} · ${followUpLabel[outcome]}`, { duration: 2500 });
    onClose();
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>Follow up · {res.guestName}</DialogTitle>
        <DialogDescription>
          Expected {res.arrivalDate === DEMO_DATE ? "today" : fmtDay(res.arrivalDate)} at{" "}
          {res.expectedCheckIn}. Call{" "}
          <bdi dir="ltr">
            <a href={`tel:${res.phone.replace(/\s/g, "")}`}>{res.phone}</a>
          </bdi>{" "}
          and log what happened.
        </DialogDescription>
      </DialogHeader>
      <form className="form-grid" onSubmit={submit}>
        <fieldset className="users-fieldset">
          <legend>Result of the call</legend>
          <div className="chip-row">
            {(["coming", "no_answer", "cancelled", "no_show"] as FollowUpOutcome[]).map((o) => (
              <button
                type="button"
                key={o}
                aria-pressed={outcome === o}
                className={cn("filter-chip", outcome === o && "filter-chip-on")}
                onClick={() => setOutcome(o)}
              >
                {outcome === o ? "✓ " : ""}
                {followUpLabel[o]}
              </button>
            ))}
          </div>
        </fieldset>
        {outcome === "coming" ? (
          <label>
            New arrival time
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              autoFocus
            />
          </label>
        ) : null}
        {outcome === "no_show" || outcome === "cancelled" ? (
          <p className="muted-line">
            The booking closes
            {res.roomId ? ` and room ${res.roomId} is released for other guests` : ""}.
          </p>
        ) : null}
        {outcome === "no_answer" ? (
          <p className="muted-line">It stays in Follow up so someone tries again.</p>
        ) : null}
        <label>
          Note <span className="label-optional">optional</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Flight delayed, landing 15:40"
          />
        </label>
        <DialogFooter>
          <Button type="button" variant="hmsGhost" size="hmsMd" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="hmsPrimary" size="hmsMd">
            Save
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
