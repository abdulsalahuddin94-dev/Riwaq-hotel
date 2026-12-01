import { requestTitle } from "./guest-request-bits";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, LogIn, LogOut, RotateCcw, Send, ShieldCheck, UserRoundCog, XCircle, Zap } from "./msym";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectField } from "./fields";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AI_INSPECTOR_NAME, fmtDuration, fmtTime, hkLabel, inspectionPoints } from "@/lib/demo-data";
import {
  activeMinutes,
  actorFor,
  anomalyLabel,
  displayStatus,
  hms,
  isReady,
  lastInspection,
  notReadyReasons,
  roomEvents,
  staffName,
  stdMinutes,
  useHms,
} from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { QueueGuestDialog, SendRequestDialog } from "./desktop-dialogs";
import { HeritageNotice } from "./room-components";
import { RoomDrawerHeader } from "./room-drawer-header";
import { GuestLikes, MinibarBox, RoomSignals } from "./smart-panels";
import { Card } from "@/components/ui/card";

export function RoomDrawer({ number, onClose, overlay = "dim" }: { number: string | null; onClose: () => void; overlay?: "dim" | "clear" }) {
  return (
    <Sheet open={!!number} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" overlay={overlay} className="room-drawer w-full overflow-y-auto p-0 sm:max-w-[580px]" data-platform="desktop">
        {number ? <RoomDrawerBody number={number} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function RoomDrawerBody({ number }: { number: string }) {
  const s = useHms();
  const room = s.rooms.find((r) => r.number === number);
  const [queueOpen, setQueueOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  if (!room) return null;
  const actor = actorFor(s, "desktop");
  const persona = s.desktopPersona;
  const status = displayStatus(room, s.settings);
  const ready = isReady(s, room);
  const reasons = notReadyReasons(s, room);
  const events = roomEvents(s, number).slice().reverse();
  const inspection = lastInspection(room);
  const minutes = activeMinutes(s, room);
  const attendants = s.staff.filter((p) => p.active !== false && p.role === "ATTENDANT");
  const isManager = persona === "Manager";
  const isFrontDesk = persona === "Front Desk" || persona === "Manager";
  /** Reception sees the AI-verified state only; details stay with the manager (owner, 2026-11-18; AI since 2026-11-29). */
  const lite = persona === "Front Desk";
  const openRequests = s.requests.filter((q) => q.room === number && (q.status === "pending" || q.status === "acknowledged"));

  return (
    <div className="drawer-body">
      <RoomDrawerHeader room={room} status={status} />

      <div className={cn("readiness-box", ready ? "readiness-yes" : "readiness-no")}>
        {ready ? <CheckCircle2 aria-hidden="true" /> : <XCircle aria-hidden="true" />}
        <div>
          <strong>{ready ? "Ready (internal)" : "Not ready for check-in"}</strong>
          <p>{ready ? "Vacant, inspected, and no active blocks." : reasons.join(" · ")}</p>
          <p className="pms-note">Internal readiness · PMS sync not connected</p>
        </div>
      </div>

      <RoomSignals s={s} room={room} />

      <AiCheck inspection={inspection} photoBy={inspection?.photoBy ? staffName(s, inspection.photoBy) : ""} hk={hkLabel[room.hk]} />

      <GuestLikes s={s} room={room} />

      <MinibarBox s={s} room={room} canPost={isFrontDesk} />

      {lite ? null : <HeritageNotice room={room} compact />}

      {lite ? (
        <dl className="fact-grid">
          <div><dt>Occupancy</dt><dd>{room.occupancy === "OCCUPIED" ? `Occupied${room.guest ? ` · ${room.guest}` : ""}` : "Vacant"}</dd></div>
          {room.arrival ? <div><dt>Arrival</dt><dd>{room.arrival.guest} · {room.arrival.eta}</dd></div> : null}
          {openRequests.map((q) => (
            <div key={q.id}><dt>Request</dt><dd>{requestTitle(q)} · {q.status === "pending" ? "sent" : "on the way"}</dd></div>
          ))}
        </dl>
      ) : (
      <dl className="fact-grid">
        <div><dt>Occupancy</dt><dd>{room.occupancy === "OCCUPIED" ? `Occupied${room.guest ? ` · ${room.guest}` : ""}` : "Vacant"}</dd></div>
        <div><dt>Housekeeping</dt><dd>{hkLabel[room.hk]}{room.pauseReason ? ` · ${room.pauseReason}` : ""}</dd></div>
        <div><dt>Housekeeper</dt><dd>{room.attendant ? staffName(s, room.attendant) : "Unassigned"}</dd></div>
        <div><dt>Started</dt><dd>{fmtTime(room.startedAt)}</dd></div>
        <div><dt>Finished</dt><dd>{fmtTime(room.completedAt)}</dd></div>
        <div><dt>Active time</dt><dd>{minutes === undefined ? "—" : `${fmtDuration(minutes)} (std ${stdMinutes(room)} min)`}</dd></div>
        {room.arrival ? <div><dt>Arrival</dt><dd>{room.arrival.guest} · {room.arrival.eta}</dd></div> : null}
        {room.note ? <div><dt>Note</dt><dd>{room.note}</dd></div> : null}
      </dl>
      )}

      {room.anomalies.length && persona !== "Front Desk" ? (
        <div className="anomaly-box">
          <AlertTriangle aria-hidden="true" />
          <div>
            <strong>Accountability signals</strong>
            {room.anomalies.map((a) => (
              <p key={a}>{anomalyLabel[a]}</p>
            ))}
          </div>
        </div>
      ) : null}

      <div className="drawer-actions">
        {isFrontDesk && ready ? (
          <Button variant="hmsPrimary" size="hmsMd" onClick={() => { hms.checkIn(number, actor); toast.success(`Room ${number} checked in`, { duration: 3000 }); }}>
            <LogIn aria-hidden="true" /> Check in
          </Button>
        ) : null}
        {isFrontDesk && room.occupancy === "OCCUPIED" ? (
          <Button variant="hmsSecondary" size="hmsMd" onClick={() => { hms.checkOut(number, actor); toast.success(`Room ${number} checked out → Dirty`, { duration: 3000 }); }}>
            <LogOut aria-hidden="true" /> Check out
          </Button>
        ) : null}
        {isFrontDesk && !ready && room.occupancy === "VACANT" && !room.block && !room.queue ? (
          <Button variant="hmsSecondary" size="hmsMd" onClick={() => setQueueOpen(true)}>
            <Zap aria-hidden="true" /> Queue guest
          </Button>
        ) : null}
        {isFrontDesk && !room.block ? (
          <Button variant="hmsGhost" size="hmsMd" onClick={() => setRequestOpen(true)}>
            <Send aria-hidden="true" /> Send request
          </Button>
        ) : null}
        {room.queue && isFrontDesk ? (
          <Button variant="hmsGhost" size="hmsMd" onClick={() => { hms.clearQueue(number, actor); toast.success("Queue cleared", { duration: 2500 }); }}>
            Clear queue
          </Button>
        ) : null}
        {isManager && room.hk === "CLEAN" ? (
          <Button variant="hmsPrimary" size="hmsMd" onClick={() => { hms.remoteApprove(number, actor); toast.success(`Room ${number} remotely approved`, { duration: 3000 }); }}>
            <ShieldCheck aria-hidden="true" /> Remote approve
          </Button>
        ) : null}
        {isManager && room.hk !== "DIRTY" && room.occupancy === "VACANT" ? (
          <Button variant="hmsGhost" size="hmsMd" onClick={() => { hms.resetStatus(number, actor, "Manager override"); toast.success(`Room ${number} reset to Dirty`, { duration: 3000 }); }}>
            <RotateCcw aria-hidden="true" /> Reset to dirty
          </Button>
        ) : null}
        {room.dnd && isManager ? (
          <Button variant="hmsGhost" size="hmsMd" onClick={() => { hms.clearDnd(number, actor, "DND cleared by manager"); toast.success("DND cleared", { duration: 2500 }); }}>
            Clear DND
          </Button>
        ) : null}
        {isManager && !room.block ? (
          <SelectField
            className="drawer-assign"
            aria-label="Assign housekeeper"
            lead={<UserRoundCog aria-hidden="true" className="ds-lead" />}
            value={room.attendant ?? "none"}
            onChange={(v) => {
              const who = v === "none" ? null : v;
              hms.assignRoom(number, who, actor);
              toast.success(who ? `Assigned to ${staffName(s, who)}` : "Room unassigned", { duration: 2500 });
            }}
            options={[{ value: "none", label: "Unassigned" }, ...attendants.map((a) => ({ value: a.id, label: a.name }))]}
          />
        ) : null}
      </div>

      {lite ? null : (
      <Tabs defaultValue="inspection" className="drawer-tabs">
        <TabsList>
          <TabsTrigger value="inspection">AI inspections ({room.inspections.length})</TabsTrigger>
          <TabsTrigger value="timeline">Timeline ({events.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline">
          <ol className="audit-list">
            {events.length === 0 ? <li className="muted-line">No activity today.</li> : null}
            {events.map((e) => (
              <li key={e.id} className={cn(e.override && "audit-override")}>
                <time>{fmtTime(e.at)}</time>
                <div>
                  <strong>{staffName(s, e.actor)}</strong>
                  <span>{e.text}</span>
                  {e.override ? <em>Override</em> : null}
                </div>
              </li>
            ))}
          </ol>
        </TabsContent>

        <TabsContent value="inspection">
          {room.inspections.length === 0 ? <p className="muted-line">No inspection yet.</p> : null}
          {room.inspections
            .slice()
            .reverse()
            .map((ins, index) => (
              <Card asChild variant="inset" key={`${ins.at}-${index}`}><article className={cn("inspection-result", ins.result === "PASSED" ? "inspection-pass" : "inspection-fail")}>
                <header>
                  <ClipboardCheck aria-hidden="true" />
                  <strong>{ins.result === "PASSED" ? "Passed" : "Failed"} · {ins.score}/100{ins.points ? ` · ${ins.points}/${ins.points} points` : ""}</strong>
                  <span>{staffName(s, ins.by)} · {fmtTime(ins.at)}{ins.photoBy ? ` · photo by ${staffName(s, ins.photoBy)}` : ""}</span>
                </header>
                {ins.failed.length ? (
                  <ul>
                    {ins.failed.map((id) => (
                      <li key={id}>✘ {inspectionPoints.find((p) => p.id === id)?.label ?? id}</li>
                    ))}
                  </ul>
                ) : null}
                {ins.note ? <p>“{ins.note}”{ins.photo ? " · 📷 photo attached" : ""}</p> : null}
              </article></Card>
            ))}
        </TabsContent>
      </Tabs>
      )}

      <QueueGuestDialog open={queueOpen} onOpenChange={setQueueOpen} defaultRoom={number} />
      <SendRequestDialog open={requestOpen} onOpenChange={setRequestOpen} defaultRoom={number} />
    </div>
  );
}

/**
 * The room state as the AI photo inspection verified it. Reception sees this, not the attendant's
 * checklist (owner, 2026-11-18): the inspection is the confirmation that matters at the desk. Since
 * 2026-11-29 the attendant's photo is the inspection; there is no supervisor step.
 */
function AiCheck({ inspection, photoBy, hk }: { inspection: ReturnType<typeof lastInspection>; photoBy: string; hk: string }) {
  if (!inspection) {
    return (
      <Card asChild variant="inset"><div className="ai-check ai-check-pending">
        <Clock aria-hidden="true" />
        <div>
          <span className="ai-check-eyebrow">AI photo inspection</span>
          <strong>Not inspected yet</strong>
          <p>Runs when the attendant photographs the finished room. Housekeeping status: {hk}.</p>
        </div>
      </div></Card>
    );
  }
  const passed = inspection.result === "PASSED";
  return (
    <Card asChild variant="inset"><div className={cn("ai-check", passed ? "ai-check-pass" : "ai-check-fail")}>
      {passed ? <ShieldCheck aria-hidden="true" /> : <XCircle aria-hidden="true" />}
      <div>
        <span className="ai-check-eyebrow">AI photo inspection</span>
        <strong>{passed ? "Passed · room ready" : "Needs another pass"} · {inspection.score}/100</strong>
        <p>
          {inspection.points ? `${inspection.points}/${inspection.points} points passed · ` : ""}
          {AI_INSPECTOR_NAME} at {fmtTime(inspection.at)}{photoBy ? ` · photo by ${photoBy}` : ""}
        </p>
      </div>
    </div></Card>
  );
}
