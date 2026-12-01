import { extrasTotal } from "@/lib/guest-services";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowUp,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Clock,
  Crown,
  KeyRound,
  LogIn,
  LogOut,
  Pencil,
  Phone,
  Receipt,
  Users,
  X,
  Zap,
} from "./msym";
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
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { ChoiceCards, DateField, NumberField, SelectField, TextField, TimeField } from "./fields";
import {
  addDays,
  daysBetween,
  DEMO_DATE,
  fmtDay,
  fmtQar,
  fmtTime,
  minibarCatalog,
  minibarTotal,
  nightlyRate,
  type PaymentMethod,
  type Reservation,
  ROOM_RATES,
  ROOM_TYPES,
  type RoomType,
  stayNights,
  stayTotal,
  wingShort,
} from "@/lib/demo-data";
import {
  actorFor,
  displayStatus,
  freeRooms,
  hms,
  isReady,
  needsFollowUp,
  resEnd,
  roomConflicts,
  sellableFor,
  staffName,
  suggestRoom,
  useHms,
  type HmsState,
} from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { StatusChip } from "./status";

/* ───────────────────────── Shared UI state ─────────────────────────
 * One small store so the calendar, the Reservations list and the booking panel can open the
 * same dialogs. */

export type NewBookingPrefill = {
  arrivalDate?: string;
  nights?: number;
  roomType?: RoomType;
  roomId?: string | null;
  guests?: number;
  source?: Reservation["source"];
};
export type ChangeProposal = { arrivalDate?: string; nights?: number; roomId?: string | null; focus?: "dates" | "room" };
type DialogState =
  | { kind: "new"; prefill: NewBookingPrefill }
  | { kind: "availability"; from?: string }
  | { kind: "change"; id: string; proposal: ChangeProposal }
  | { kind: "checkin"; id: string }
  | { kind: "checkout"; id: string }
  | { kind: "cancel"; id: string };
type UiState = { sheet: string | null; dialog: DialogState | null; highlight: { from: string; nights: number } | null; focusRes: string | null };

let ui: UiState = { sheet: null, dialog: null, highlight: null, focusRes: null };
const uiListeners = new Set<() => void>();
function setUi(patch: Partial<UiState>) {
  ui = { ...ui, ...patch };
  uiListeners.forEach((l) => l());
}
export const bookingUi = {
  openSheet: (id: string | null) => setUi({ sheet: id }),
  open: (dialog: DialogState | null) => setUi({ dialog }),
  highlight: (h: UiState["highlight"]) => setUi({ highlight: h }),
  /** Ask the calendar to scroll to a booking and open it (from the Reservations list). */
  focus: (id: string | null) => setUi({ focusRes: id }),
};
export function useBookingUi() {
  return useSyncExternalStore(
    (l) => {
      uiListeners.add(l);
      return () => uiListeners.delete(l);
    },
    () => ui,
    () => ui,
  );
}

/* ───────────────────────── Helpers ───────────────────────── */

/** Most guests each room type sleeps (extra bed included). */
export const CAPACITY: Record<RoomType, number> = { Standard: 2, Deluxe: 3, Suite: 5 };
const TYPE_RANK: Record<RoomType, number> = { Standard: 0, Deluxe: 1, Suite: 2 };

export function pricedType(res: Reservation): RoomType {
  return res.priceType ?? res.roomType;
}

export function resTotal(res: Reservation) {
  return stayTotal(pricedType(res), res.arrivalDate, res.nights);
}

export type BarState = "inhouse" | "departing" | "arriving" | "late" | "booked" | "out" | "unplaced";

export function barState(s: HmsState, res: Reservation): BarState {
  if (res.status === "checked_out") return "out";
  if (res.status === "checked_in") return resEnd(res) <= DEMO_DATE ? "departing" : "inhouse";
  if (needsFollowUp(s, res)) return "late";
  if (res.arrivalDate <= DEMO_DATE) return "arriving";
  return res.roomId ? "booked" : "unplaced";
}

export const barMeta: Record<BarState, { label: string; icon: typeof LogIn }> = {
  inhouse: { label: "In house", icon: BedDouble },
  departing: { label: "Departs today", icon: LogOut },
  arriving: { label: "Arrives today", icon: LogIn },
  late: { label: "Not arrived, call", icon: Phone },
  booked: { label: "Confirmed", icon: CalendarDays },
  out: { label: "Checked out", icon: CheckCircle2 },
  unplaced: { label: "No room yet", icon: CalendarDays },
};

function nightsLabel(n: number) {
  return `${n} night${n === 1 ? "" : "s"}`;
}

function rangeLabel(arrival: string, nights: number) {
  return `${fmtDay(arrival)} → ${fmtDay(addDays(arrival, nights))}`;
}

/** The two dates a guest gives on the phone: arrival and departure, kept in sync with nights. */
function DateRange({
  arrival,
  nights,
  onChange,
  lockArrival = false,
  minArrival = DEMO_DATE,
}: {
  arrival: string;
  nights: number;
  onChange: (arrival: string, nights: number) => void;
  lockArrival?: boolean;
  minArrival?: string;
}) {
  const departure = addDays(arrival, nights);
  const stay = { from: arrival, to: departure };
  return (
    <>
      <label>
        Arrival
        <DateField value={arrival} min={minArrival} disabled={lockArrival} stay={stay} today={DEMO_DATE} onChange={(v) => onChange(v, nights)} />
      </label>
      <label>
        Departure
        <DateField
          value={departure}
          min={addDays(arrival, lockArrival ? Math.max(0, daysBetween(arrival, DEMO_DATE)) || 1 : 1)}
          stay={stay}
          today={DEMO_DATE}
          onChange={(v) => {
            const n = daysBetween(arrival, v);
            if (n >= 1) onChange(arrival, n);
          }}
        />
      </label>
    </>
  );
}

function RateLines({ type, arrival, nights }: { type: RoomType; arrival: string; nights: number }) {
  const groups = new Map<number, number>();
  for (const d of stayNights(arrival, nights)) {
    const r = nightlyRate(type, d);
    groups.set(r, (groups.get(r) ?? 0) + 1);
  }
  return (
    <ul className="folio-lines">
      {Array.from(groups, ([rate, count]) => (
        <li key={rate}>
          <span>
            {type} · {nightsLabel(count)} × {fmtQar(rate)}
            {rate !== ROOM_RATES[type] ? <small> Thu/Fri rate</small> : null}
          </span>
          <b>{fmtQar(rate * count)}</b>
        </li>
      ))}
    </ul>
  );
}

/* ───────────────────────── Layer ───────────────────────── */

/** Mount once per page that books (Front Desk calendar, Reservations). */
export function BookingLayer() {
  const u = useBookingUi();
  const close = () => bookingUi.open(null);
  const d = u.dialog;
  return (
    <>
      <BookingSheet id={u.sheet} onClose={() => bookingUi.openSheet(null)} />
      {d?.kind === "new" ? <NewBookingDialog prefill={d.prefill} onClose={close} /> : null}
      {d?.kind === "availability" ? <AvailabilityDialog from={d.from} onClose={close} /> : null}
      {d?.kind === "change" ? <ChangeBookingDialog id={d.id} proposal={d.proposal} onClose={close} /> : null}
      {d?.kind === "checkin" ? <CheckInDialog id={d.id} onClose={close} /> : null}
      {d?.kind === "checkout" ? <CheckOutDialog id={d.id} onClose={close} /> : null}
      {d?.kind === "cancel" ? <CancelDialog id={d.id} onClose={close} /> : null}
    </>
  );
}

/* ───────────────────────── Availability (phone caller) ───────────────────────── */

function AvailabilityDialog({ from, onClose }: { from?: string | undefined; onClose: () => void }) {
  const s = useHms();
  const [arrival, setArrival] = useState(from && from >= DEMO_DATE ? from : DEMO_DATE);
  const [nights, setNights] = useState(2);
  const [guests, setGuests] = useState(2);
  const rows = ROOM_TYPES.map((type) => {
    const left = sellableFor(s, type, arrival, nights);
    let next: string | null = null;
    if (left === 0) {
      for (let i = 1; i <= 14 && !next; i++) {
        for (const dir of [1, -1]) {
          const d = addDays(arrival, i * dir);
          if (d >= DEMO_DATE && sellableFor(s, type, d, nights) > 0) {
            next = d;
            break;
          }
        }
      }
    }
    return { type, left, next, total: stayTotal(type, arrival, nights), fits: guests <= CAPACITY[type] };
  });
  const book = (type: RoomType, from = arrival) => {
    bookingUi.highlight({ from, nights });
    bookingUi.open({ kind: "new", prefill: { arrivalDate: from, nights, roomType: type, guests, source: "Phone" } });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog hms-dialog-wide">
        <DialogHeader>
          <DialogTitle>Check availability</DialogTitle>
          <DialogDescription>For a guest on the phone: enter their dates, read them the rooms and prices, and book in one step.</DialogDescription>
        </DialogHeader>
        <div className="form-grid avail-form">
          <DateRange arrival={arrival} nights={nights} onChange={(a, n) => { setArrival(a); setNights(n); }} />
          <label>
            Guests
            <NumberField min={1} max={8} value={guests} onChange={setGuests} />
          </label>
        </div>
        <p className="muted-line">
          <CalendarDays aria-hidden="true" className="inline-icon" /> {rangeLabel(arrival, nights)} · {nightsLabel(nights)} · rates include service charge and taxes
        </p>
        <ul className="avail-list">
          {rows.map((r) => (
            <li key={r.type} className={cn(!r.left && "avail-none", !r.fits && "avail-none")}>
              <div className="avail-type">
                <strong>{r.type}</strong>
                <span>Sleeps up to {CAPACITY[r.type]} · from {fmtQar(ROOM_RATES[r.type])} a night</span>
              </div>
              <div className="avail-left">
                {r.left ? (
                  <span className="avail-chip avail-chip-ok"><CheckCircle2 aria-hidden="true" /> {r.left} available</span>
                ) : (
                  <span className="avail-chip avail-chip-none"><X aria-hidden="true" /> Sold out</span>
                )}
                {!r.fits ? <small>Too small for {guests} guests</small> : null}
                {!r.left && r.next ? <small>Free {rangeLabel(r.next, nights)}</small> : null}
              </div>
              <div className="avail-total">
                <strong>{fmtQar(r.total)}</strong>
                <span>total stay</span>
              </div>
              <div className="avail-actions">
                {r.left && r.fits ? (
                  <Button variant="hmsPrimary" size="hmsSm" onClick={() => book(r.type)}>Book</Button>
                ) : r.next && r.fits ? (
                  <Button variant="hmsGhost" size="hmsSm" onClick={() => { setArrival(r.next!); }}>Try these dates</Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="hmsGhost" size="hmsMd" onClick={() => { bookingUi.highlight({ from: arrival, nights }); onClose(); }}>
            Show these dates on the calendar
          </Button>
          <Button variant="hmsSecondary" size="hmsMd" onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── New booking (walk-in, phone, email) ───────────────────────── */

function NewBookingDialog({ prefill, onClose }: { prefill: NewBookingPrefill; onClose: () => void }) {
  const s = useHms();
  const actor = actorFor(s, "desktop");
  const prefRoom = prefill.roomId ? s.rooms.find((r) => r.number === prefill.roomId) : undefined;
  const [arrival, setArrival] = useState(prefill.arrivalDate ?? DEMO_DATE);
  const [nights, setNights] = useState(prefill.nights ?? 1);
  const [guests, setGuests] = useState(prefill.guests ?? (prefRoom?.type === "Suite" ? 2 : 1));
  const [type, setType] = useState<RoomType>(prefRoom?.type ?? prefill.roomType ?? "Standard");
  const [roomId, setRoomId] = useState<string>(prefill.roomId ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState<Reservation["source"]>(prefill.source ?? (arrival === DEMO_DATE ? "Walk-in" : "Phone"));
  const [eta, setEta] = useState(arrival === DEMO_DATE ? fmtTime(Math.min(23 * 60 + 30, Math.ceil((s.engineMinute + 5) / 15) * 15)) : "15:00");
  const [vip, setVip] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod>("Card");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const rooms = useMemo(
    () => freeRooms(s, type, arrival, nights).filter((r) => !(arrival === DEMO_DATE && r.occupancy === "OCCUPIED")),
    [s, type, arrival, nights],
  );
  // Keep a valid room picked: the one asked for if still free, else the best suggestion.
  useEffect(() => {
    if (roomId && rooms.some((r) => r.number === roomId)) return;
    if (roomId === "none") return;
    setRoomId(suggestRoom(s, type, arrival, nights)?.number ?? "none");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, arrival, nights]);
  const room = s.rooms.find((r) => r.number === roomId);
  const total = stayTotal(type, arrival, nights);
  const canCheckInNow = arrival === DEMO_DATE && !!room && isReady(s, room) && !room.arrival;

  const submit = (checkInNow: boolean) => {
    const guestName = name.trim().replace(/\s+/g, " ");
    if (guestName.split(" ").length < 2) return setError("Enter the guest's full name.");
    if (phone.replace(/\D/g, "").length < 7) return setError("Enter a phone number.");
    if (guests > CAPACITY[type]) return setError(`A ${type} room sleeps up to ${CAPACITY[type]}. Pick a bigger room type.`);
    if (sellableFor(s, type, arrival, nights) <= 0 && !room) return setError(`No ${type} room is free for these dates.`);
    const placed = room ? room.number : null;
    const { code, id } = hms.createReservation(
      {
        guestName,
        phone: phone.trim(),
        email: email.trim() || undefined,
        roomType: type,
        guests,
        arrivalDate: arrival,
        nights,
        expectedCheckIn: checkInNow ? fmtTime(s.engineMinute) : eta,
        expectedCheckOut: "12:00",
        vip,
        source,
        notes: notes.trim() || undefined,
        payment,
        roomId: placed,
      },
      actor,
    );
    onClose();
    if (checkInNow) {
      bookingUi.open({ kind: "checkin", id });
    } else {
      toast.success(`Booked · ${code} · ${guestName}${placed ? ` · room ${placed}` : ""}`, {
        description: `${rangeLabel(arrival, nights)} · ${fmtQar(total)} · confirmation sent to the guest`,
        duration: 4000,
      });
      bookingUi.openSheet(id);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog hms-dialog-wide">
        <DialogHeader>
          <DialogTitle>New booking</DialogTitle>
          <DialogDescription>Dates and room first, then the guest. The price updates as you go.</DialogDescription>
        </DialogHeader>
        <form
          className="form-grid form-grid-2"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
        >
          <div className="span-2 form-grid booking-dates">
            <DateRange arrival={arrival} nights={nights} onChange={(a, n) => { setArrival(a); setNights(n); setError(null); }} />
            <label>
              Guests
              <NumberField min={1} max={8} value={guests} onChange={setGuests} />
            </label>
          </div>
          <div className="span-2 type-field">
            <span className="field-label" id="nb-type">Room type</span>
            <ChoiceCards
              aria-label="Room type"
              className="type-cards"
              value={type}
              onChange={(v) => { setType(v as RoomType); setRoomId(""); }}
              options={ROOM_TYPES.map((t) => {
                const left = sellableFor(s, t, arrival, nights);
                const fits = guests <= CAPACITY[t];
                return {
                  value: t,
                  off: !left || !fits,
                  label: (
                    <>
                      <strong>{t}</strong>
                      <span>{fmtQar(stayTotal(t, arrival, nights))}</span>
                    </>
                  ),
                  hint: `${left ? `${left} left` : "Sold out"} · sleeps ${CAPACITY[t]}`,
                };
              })}
            />
          </div>
          <label className="span-2">
            Room
            <SelectField
              value={roomId || "none"}
              onChange={setRoomId}
              options={[
                { value: "none", label: "No room yet", hint: "place it later" },
                ...rooms.map((r) => ({
                  value: r.number,
                  label: `${r.number} · ${wingShort(r.floor)}`,
                  hint: [arrival === DEMO_DATE ? (isReady(s, r) ? "ready now" : "being prepared") : "", r.arrival ? "held for another arrival" : ""].filter(Boolean).join(" · ") || undefined,
                })),
              ]}
            />
          </label>
          <label className="span-2">
            Guest name
            <TextField autoFocus value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Ms. Laila Mansour" autoComplete="off" />
          </label>
          <label>
            Phone
            <TextField value={phone} onChange={(e) => { setPhone(e.target.value); setError(null); }} placeholder="+974 5555 0000" inputMode="tel" dir="ltr" />
          </label>
          <label>
            Email <span className="label-optional">optional</span>
            <TextField type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="guest@example.com" dir="ltr" />
          </label>
          <label>
            Booked by
            <SelectField
              value={source}
              onChange={(v) => setSource(v as Reservation["source"])}
              options={(["Walk-in", "Phone", "Email", "Website"] as const).map((t) => ({ value: t, label: t }))}
            />
          </label>
          <label>
            Expected arrival time
            <TimeField value={eta} onChange={setEta} />
          </label>
          <label>
            Guarantee
            <SelectField value={payment} onChange={(v) => setPayment(v as PaymentMethod)} options={[{ value: "Card", label: "Card on file" }, { value: "Cash", label: "Pay at the hotel" }, { value: "Company", label: "Company account" }]} />
          </label>
          <label>
            Notes <span className="label-optional">optional</span>
            <TextField value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Late flight, baby cot" />
          </label>
          <label className="span-2 request-urgent">
            <Switch checked={vip} onCheckedChange={setVip} /> VIP guest
          </label>
          <div className="span-2 folio-box">
            <RateLines type={type} arrival={arrival} nights={nights} />
            <p className="folio-total">
              <span>Total · {rangeLabel(arrival, nights)}</span>
              <b>{fmtQar(total)}</b>
            </p>
          </div>
          {error ? (
            <p className="form-error span-2" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter className="span-2">
            <Button type="button" variant="hmsGhost" size="hmsMd" onClick={onClose}>Cancel</Button>
            {canCheckInNow ? (
              <Button type="button" variant="hmsSecondary" size="hmsMd" onClick={() => submit(true)}>
                <LogIn aria-hidden="true" /> Book and check in now
              </Button>
            ) : null}
            <Button type="submit" variant="hmsPrimary" size="hmsMd">Confirm booking</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── Change dates, length, room, upgrade ───────────────────────── */

const CHANGE_REASONS = ["Guest asked", "Upgrade for a loyal guest", "Room issue", "Overbooked room type", "Other"];

function ChangeBookingDialog({ id, proposal, onClose }: { id: string; proposal: ChangeProposal; onClose: () => void }) {
  const s = useHms();
  const res = s.reservations.find((r) => r.id === id);
  const actor = actorFor(s, "desktop");
  const inHouse = res?.status === "checked_in";
  const [arrival, setArrival] = useState(proposal.arrivalDate ?? res?.arrivalDate ?? DEMO_DATE);
  const [nights, setNights] = useState(proposal.nights ?? res?.nights ?? 1);
  const [roomId, setRoomId] = useState<string>(proposal.roomId ?? res?.roomId ?? "");
  const [charge, setCharge] = useState<"new" | "keep">("new");
  const [reason, setReason] = useState(CHANGE_REASONS[0]!);
  const [notify, setNotify] = useState(true);
  if (!res) return null;
  const target = s.rooms.find((r) => r.number === roomId);
  const oldType = pricedType(res);
  const newRoomType = target?.type ?? res.roomType;
  const upgrade = TYPE_RANK[newRoomType] > TYPE_RANK[res.roomType];
  const downgrade = TYPE_RANK[newRoomType] < TYPE_RANK[res.roomType];
  const newPriced: RoomType = upgrade && charge === "keep" ? oldType : newRoomType === res.roomType ? oldType : newRoomType;
  const conflict = roomId ? roomConflicts(s, roomId, arrival, nights, res.id) : null;
  const oldTotal = resTotal(res);
  const newTotal = stayTotal(newPriced, arrival, nights);
  const diff = newTotal - oldTotal;
  const moveNow = inHouse && roomId !== res.roomId;
  const moveTargetNotReady = moveNow && !!target && !isReady(s, target);
  const sameTypeAlternatives = freeRooms(s, res.roomType, arrival, nights, res.id)
    .filter((r) => r.number !== roomId && !(inHouse && !isReady(s, r)) && !(arrival <= DEMO_DATE && r.occupancy === "OCCUPIED" && r.number !== res.roomId))
    .slice(0, 6);
  const roomChoices = ROOM_TYPES.map((t) => ({
    type: t,
    rooms: freeRooms(s, t, arrival, nights, res.id).filter(
      (r) => r.number === res.roomId || !(arrival <= DEMO_DATE && r.occupancy === "OCCUPIED") ,
    ),
  }));
  const changed = arrival !== res.arrivalDate || nights !== res.nights || (roomId || null) !== res.roomId || newPriced !== oldType;
  const blocked = !changed || (conflict && !conflict.free) || moveTargetNotReady || (!inHouse && arrival < DEMO_DATE) || (inHouse && resEnd({ ...res, nights }) < DEMO_DATE);

  const describe = () => {
    const parts: string[] = [];
    if (arrival !== res.arrivalDate) parts.push(`Dates moved ${rangeLabel(res.arrivalDate, res.nights)} → ${rangeLabel(arrival, nights)}`);
    else if (nights > res.nights) parts.push(`Extended by ${nightsLabel(nights - res.nights)} · now leaves ${fmtDay(addDays(arrival, nights))}`);
    else if (nights < res.nights) parts.push(`Shortened by ${nightsLabel(res.nights - nights)} · now leaves ${fmtDay(addDays(arrival, nights))}`);
    if ((roomId || null) !== res.roomId) {
      const kind = upgrade ? (charge === "keep" ? "complimentary upgrade" : "upgrade") : downgrade ? "downgrade" : "room move";
      parts.push(res.roomId ? `Room ${res.roomId} → ${roomId || "no room"} (${kind}${upgrade || downgrade ? `, ${res.roomType} → ${newRoomType}` : ""})` : `Room ${roomId} assigned`);
    }
    if (diff) parts.push(`${diff > 0 ? "+" : "−"}${fmtQar(Math.abs(diff))}`);
    return `${parts.join(" · ")} · ${reason}`;
  };

  const save = () => {
    hms.updateReservation(
      res.id,
      {
        ...(arrival !== res.arrivalDate ? { arrivalDate: arrival } : {}),
        ...(nights !== res.nights ? { nights } : {}),
        ...((roomId || null) !== res.roomId ? { roomId: roomId || null } : {}),
        priceType: newPriced,
      },
      actor,
      describe(),
    );
    toast.success(`${res.guestName} · booking updated`, {
      description: `${rangeLabel(arrival, nights)}${roomId ? ` · room ${roomId}` : ""} · ${fmtQar(newTotal)}${notify ? " · updated confirmation sent" : ""}`,
      duration: 4000,
    });
    onClose();
    bookingUi.openSheet(res.id);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog hms-dialog-wide">
        <DialogHeader>
          <DialogTitle>Change booking · {res.guestName}</DialogTitle>
          <DialogDescription>
            {res.code} · {inHouse ? "in house, the arrival date can't change" : `${res.source} booking`}. Check the new dates and room, then confirm.
          </DialogDescription>
        </DialogHeader>
        <div className="form-grid form-grid-2">
          <div className="span-2 form-grid booking-dates">
            <DateRange
              arrival={arrival}
              nights={nights}
              lockArrival={inHouse}
              minArrival={inHouse ? res.arrivalDate : DEMO_DATE}
              onChange={(a, n) => { setArrival(a); setNights(n); }}
            />
            <label>
              Nights
              <NumberField min={1} max={60} value={nights} onChange={setNights} />
            </label>
          </div>
          <label className="span-2">
            Room {inHouse ? <span className="label-optional">moving now needs a ready room</span> : null}
            <SelectField
              value={roomId || "none"}
              onChange={(v) => setRoomId(v === "none" ? "" : v)}
              options={[
                ...(!inHouse ? [{ value: "none", label: "No room yet" }] : []),
                ...(roomId && !roomChoices.some((g) => g.rooms.some((r) => r.number === roomId)) ? [{ value: roomId, label: roomId, hint: "taken on these dates" }] : []),
                ...roomChoices.flatMap((g) =>
                  g.rooms.map((r) => ({
                    value: r.number,
                    group: `${g.type}${g.type === res.roomType ? " · same type" : TYPE_RANK[g.type] > TYPE_RANK[res.roomType] ? ` · upgrade, ${fmtQar(ROOM_RATES[g.type] - ROOM_RATES[res.roomType])} more a night` : " · downgrade"}`,
                    label: `${r.number} · ${wingShort(r.floor)}`,
                    hint: r.number === res.roomId ? "current room" : arrival <= DEMO_DATE ? (isReady(s, r) ? "ready now" : "being prepared") : undefined,
                  })),
                ),
              ]}
            />
          </label>
          {upgrade ? (
            <div className="span-2 type-field">
              <span className="field-label">Upgrade {res.roomType} → {newRoomType}</span>
              <ChoiceCards
                aria-label={`Upgrade ${res.roomType} to ${newRoomType}`}
                className="choice-row"
                value={charge}
                onChange={(v) => setCharge(v as typeof charge)}
                options={[
                  { value: "new", label: `Charge the ${newRoomType} rate` },
                  { value: "keep", label: `Complimentary, keep the ${oldType} rate` },
                ]}
              />
            </div>
          ) : null}
          <label>
            Reason
            <SelectField value={reason} onChange={setReason} options={CHANGE_REASONS.map((r) => ({ value: r, label: r }))} />
          </label>
          <label className="request-urgent change-notify">
            <Switch checked={notify} onCheckedChange={setNotify} /> Send the updated confirmation to the guest
          </label>
        </div>

        {conflict && !conflict.free ? (
          <div className="conflict-box" role="alert">
            <strong>
              <X aria-hidden="true" /> Room {roomId} is not free for {rangeLabel(arrival, nights)}
            </strong>
            <span>
              {conflict.blocked ? "Out of order on part of these dates. " : ""}
              {conflict.clashes.map((c) => `${c.guestName} (${rangeLabel(c.arrivalDate, c.nights)})`).join(", ")}
            </span>
            {sameTypeAlternatives.length ? (
              <div className="conflict-alts">
                <span>Free {res.roomType} rooms for these dates:</span>
                {sameTypeAlternatives.map((r) => (
                  <button key={r.number} type="button" className="filter-chip" onClick={() => setRoomId(r.number)}>
                    {r.number} · {wingShort(r.floor)}
                  </button>
                ))}
              </div>
            ) : (
              <span>No {res.roomType} room is free for these dates. Try an upgrade or other dates.</span>
            )}
          </div>
        ) : null}
        {moveTargetNotReady ? (
          <div className="conflict-box" role="alert">
            <strong><X aria-hidden="true" /> Room {roomId} isn't ready yet</strong>
            <span>The guest is moving today, so pick a room the AI photo inspection has released.</span>
          </div>
        ) : null}

        <table className="change-compare">
          <thead>
            <tr><th /><th>Now</th><th>After the change</th></tr>
          </thead>
          <tbody>
            <tr><th>Dates</th><td>{rangeLabel(res.arrivalDate, res.nights)}</td><td className={cn(arrival !== res.arrivalDate && "changed")}>{rangeLabel(arrival, nights)}</td></tr>
            <tr><th>Nights</th><td>{res.nights}</td><td className={cn(nights !== res.nights && "changed")}>{nights}</td></tr>
            <tr><th>Room</th><td>{res.roomId ? `${res.roomId} · ${res.roomType}` : `No room · ${res.roomType}`}</td><td className={cn((roomId || null) !== res.roomId && "changed")}>{roomId ? `${roomId} · ${newRoomType}` : `No room · ${res.roomType}`}</td></tr>
            <tr><th>Rate</th><td>{oldType}</td><td className={cn(newPriced !== oldType && "changed")}>{newPriced}{upgrade && charge === "keep" ? " · complimentary upgrade" : ""}</td></tr>
            <tr className="change-total"><th>Total</th><td>{fmtQar(oldTotal)}</td><td>{fmtQar(newTotal)} <span className={cn("diff", diff > 0 ? "diff-up" : diff < 0 ? "diff-down" : "")}>{diff === 0 ? "no change" : `${diff > 0 ? "+" : "−"}${fmtQar(Math.abs(diff))}`}</span></td></tr>
          </tbody>
        </table>
        {moveNow && target && isReady(s, target) ? (
          <p className="muted-line">Room {res.roomId} goes to housekeeping for a departure clean once the guest moves.</p>
        ) : null}

        <DialogFooter>
          <Button variant="hmsGhost" size="hmsMd" onClick={onClose}>Cancel</Button>
          <Button variant="hmsPrimary" size="hmsMd" disabled={!!blocked} onClick={save}>
            <CheckCircle2 aria-hidden="true" /> Confirm change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── Check-in ───────────────────────── */

function CheckInDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useHms();
  const res = s.reservations.find((r) => r.id === id);
  const actor = actorFor(s, "desktop");
  const [idNumber, setIdNumber] = useState(res?.idNumber ?? "");
  const [payment, setPayment] = useState<PaymentMethod>(res?.payment ?? "Card");
  const [keys, setKeys] = useState(2);
  const [error, setError] = useState<string | null>(null);
  if (!res) return null;
  const room = res.roomId ? s.rooms.find((r) => r.number === res.roomId) : undefined;
  const ready = !!room && isReady(s, room);
  const nightsLeft = res.arrivalDate < DEMO_DATE ? Math.max(1, res.nights - daysBetween(res.arrivalDate, DEMO_DATE)) : res.nights;
  const readyAlternatives = freeRooms(s, res.roomType, DEMO_DATE, nightsLeft, res.id).filter((r) => isReady(s, r) && !r.arrival).slice(0, 6);

  const submit = () => {
    if (idNumber.trim().length < 5) return setError("Enter the ID or passport number from the guest's document.");
    hms.checkInReservation(res.id, { idNumber: idNumber.trim(), payment, keys }, actor);
    toast.success(`${res.guestName} checked in · room ${res.roomId}`, { description: `${keys} key card${keys > 1 ? "s" : ""} · leaves ${fmtDay(addDays(DEMO_DATE, nightsLeft))}`, duration: 4000 });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        <DialogHeader>
          <DialogTitle>Check in · {res.guestName}</DialogTitle>
          <DialogDescription>
            {res.code} · {res.guests} guest{res.guests > 1 ? "s" : ""} · {nightsLabel(nightsLeft)}, leaves {fmtDay(addDays(DEMO_DATE, nightsLeft))}
          </DialogDescription>
        </DialogHeader>
        {!room ? (
          <div className="conflict-box" role="alert">
            <strong>No room on this booking yet</strong>
            <span>Pick a ready {res.roomType} room first.</span>
            <div className="conflict-alts">
              {readyAlternatives.map((r) => (
                <button key={r.number} type="button" className="filter-chip" onClick={() => hms.updateReservation(res.id, { roomId: r.number }, actor, `Room ${r.number} assigned at check-in`)}>
                  {r.number} · {wingShort(r.floor)} · ready
                </button>
              ))}
            </div>
          </div>
        ) : !ready ? (
          <div className="conflict-box" role="alert">
            <strong>Room {room.number} isn't ready yet</strong>
            <span>
              Check-in needs a room the AI photo inspection has released. <StatusChip status={displayStatus(room, s.settings)} compact />
            </span>
            <div className="conflict-alts">
              {readyAlternatives.length ? <span>Ready {res.roomType} rooms now:</span> : null}
              {readyAlternatives.map((r) => (
                <button key={r.number} type="button" className="filter-chip" onClick={() => hms.updateReservation(res.id, { roomId: r.number }, actor, `Room ${room.number} → ${r.number} at check-in, ${r.number} was ready`)}>
                  {r.number} · {wingShort(r.floor)}
                </button>
              ))}
              {!room.queue ? (
                <Button
                  variant="hmsSecondary"
                  size="hmsSm"
                  onClick={() => {
                    hms.queueGuest(room.number, res.guestName, actor);
                    toast.success(`${res.guestName} is waiting · room ${room.number} goes first on the housekeeper's list`, { duration: 3500 });
                    onClose();
                  }}
                >
                  <Zap aria-hidden="true" /> Guest is here · clean {room.number} first
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="ready-line">
            <CheckCircle2 aria-hidden="true" /> Room {room.number} · {room.type} · {wingShort(room.floor)} is ready, AI photo inspection passed.
          </p>
        )}
        {res.prefs?.length ? (
          <div className="likes-box">
            <strong>
              <Crown aria-hidden="true" /> Returning guest · {res.stays} stays
            </strong>
            <span>{res.prefs.join(" · ")}</span>
          </div>
        ) : null}
        <div className="form-grid form-grid-2">
          <label className="span-2">
            ID or passport number
            <TextField autoFocus value={idNumber} onChange={(e) => { setIdNumber(e.target.value); setError(null); }} placeholder="e.g. 28763400012" dir="ltr" autoComplete="off" />
          </label>
          <label>
            Payment
            <SelectField value={payment} onChange={(v) => setPayment(v as PaymentMethod)} options={[{ value: "Card", label: "Card" }, { value: "Cash", label: "Cash" }, { value: "Company", label: "Company account" }]} />
          </label>
          <label>
            Key cards
            <NumberField min={1} max={4} value={keys} onChange={setKeys} />
          </label>
        </div>
        <div className="folio-box">
          <RateLines type={pricedType(res)} arrival={res.arrivalDate < DEMO_DATE ? DEMO_DATE : res.arrivalDate} nights={nightsLeft} />
          <p className="folio-total"><span>Stay total</span><b>{fmtQar(stayTotal(pricedType(res), res.arrivalDate < DEMO_DATE ? DEMO_DATE : res.arrivalDate, nightsLeft))}</b></p>
        </div>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <DialogFooter>
          <Button variant="hmsGhost" size="hmsMd" onClick={onClose}>Cancel</Button>
          <Button variant="hmsPrimary" size="hmsMd" disabled={!ready} onClick={submit}>
            <KeyRound aria-hidden="true" /> Check in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── Check-out ───────────────────────── */

function CheckOutDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useHms();
  const res = s.reservations.find((r) => r.id === id);
  const actor = actorFor(s, "desktop");
  const [payment, setPayment] = useState<PaymentMethod>(res?.payment ?? "Card");
  if (!res?.roomId) return null;
  const room = s.rooms.find((r) => r.number === res.roomId);
  const stayed = Math.max(1, daysBetween(res.arrivalDate, DEMO_DATE));
  const early = stayed < res.nights;
  const charged = early ? stayed : res.nights;
  const roomCharge = stayTotal(pricedType(res), res.arrivalDate, charged);
  const minibar = room?.minibarPosted ? 0 : minibarTotal(room?.minibar);
  const posted = room?.minibarPosted ? minibarTotal(room?.minibar) : 0;
  const extras = extrasTotal(room?.extras);
  const total = roomCharge + minibar + posted + extras;
  const submit = () => {
    hms.checkOut(res.roomId!, actor);
    toast.success(`${res.guestName} checked out · room ${res.roomId}`, { description: `${fmtQar(total)} settled by ${payment.toLowerCase()} · room sent for a departure clean`, duration: 4000 });
    onClose();
    bookingUi.openSheet(null);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        <DialogHeader>
          <DialogTitle>Check out · {res.guestName}</DialogTitle>
          <DialogDescription>
            Room {res.roomId} · {res.code} · arrived {fmtDay(res.arrivalDate)}
            {early ? ` · leaving early, booked until ${fmtDay(resEnd(res))}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="folio-box">
          <RateLines type={pricedType(res)} arrival={res.arrivalDate} nights={charged} />
          {room?.minibar?.length ? (
            <ul className="folio-lines">
              {room.minibar.map((l) => (
                <li key={`${l.item}-${l.at}`}>
                  <span>Minibar · {l.qty} × {minibarCatalog[l.item].label}{room.minibarPosted ? <small> already posted</small> : null}</span>
                  <b>{fmtQar(l.qty * minibarCatalog[l.item].price)}</b>
                </li>
              ))}
            </ul>
          ) : null}
          {room?.extras?.length ? (
            <ul className="folio-lines">
              {room.extras.map((l, i) => (
                <li key={`${l.requestId}-${i}`}>
                  <span>Room request · {l.qty} × {l.label} <small>{fmtTime(l.at)}</small></span>
                  <b>{fmtQar(l.amount)}</b>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="folio-total"><span>Total to settle</span><b>{fmtQar(total)}</b></p>
          {early ? <p className="muted-line">{nightsLabel(res.nights - stayed)} not charged: the guest leaves early.</p> : null}
        </div>
        <div className="form-grid">
          <label>
            Paid by
            <SelectField value={payment} onChange={(v) => setPayment(v as PaymentMethod)} options={[{ value: "Card", label: "Card" }, { value: "Cash", label: "Cash" }, { value: "Company", label: "Company account" }]} />
          </label>
        </div>
        <DialogFooter>
          <Button variant="hmsGhost" size="hmsMd" onClick={onClose}>Cancel</Button>
          <Button variant="hmsPrimary" size="hmsMd" onClick={submit}>
            <Receipt aria-hidden="true" /> Settle and check out
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── Cancel ───────────────────────── */

function CancelDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useHms();
  const res = s.reservations.find((r) => r.id === id);
  const [reason, setReason] = useState("Guest called to cancel");
  if (!res) return null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        <DialogHeader>
          <DialogTitle>Cancel {res.guestName}'s booking?</DialogTitle>
          <DialogDescription>
            {res.code} · {rangeLabel(res.arrivalDate, res.nights)}{res.roomId ? ` · room ${res.roomId} becomes free` : ""}.
          </DialogDescription>
        </DialogHeader>
        <div className="form-grid">
          <label>
            Reason
            <SelectField value={reason} onChange={setReason} options={["Guest called to cancel", "Plans changed", "Booked elsewhere", "Duplicate booking"].map((r) => ({ value: r, label: r }))} />
          </label>
        </div>
        <DialogFooter>
          <Button variant="hmsGhost" size="hmsMd" onClick={onClose}>Keep booking</Button>
          <Button
            variant="hmsSecondary"
            size="hmsMd"
            onClick={() => {
              hms.cancelReservation(res.id, reason, actorFor(s, "desktop"));
              toast.success(`${res.code} cancelled`, { duration: 3000 });
              onClose();
              bookingUi.openSheet(null);
            }}
          >
            Cancel booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── Booking panel ───────────────────────── */

function BookingSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const s = useHms();
  const res = id ? s.reservations.find((r) => r.id === id) : undefined;
  return (
    <Sheet open={!!res} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="room-drawer booking-sheet w-full p-0 sm:max-w-[560px]" data-platform="desktop">
        {res ? <BookingDetail s={s} res={res} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function BookingDetail({ s, res }: { s: HmsState; res: Reservation }) {
  const actor = actorFor(s, "desktop");
  const room = res.roomId ? s.rooms.find((r) => r.number === res.roomId) : undefined;
  const state = barState(s, res);
  const meta = barMeta[state];
  const Icon = meta.icon;
  const open = res.status === "expected" || res.status === "checked_in";
  const arrivesNow = res.status === "expected" && res.arrivalDate <= DEMO_DATE;
  const total = resTotal(res);
  const upgraded = pricedType(res) !== res.roomType;
  const assignable = res.status === "expected" ? freeRooms(s, res.roomType, res.arrivalDate, res.nights, res.id).filter((r) => !(res.arrivalDate <= DEMO_DATE && r.occupancy === "OCCUPIED")) : [];
  return (
    <div className="booking-detail">
      <header className="booking-head">
        <div className="booking-heading-row">
          <span className="booking-guest-avatar" aria-hidden="true">{res.guestName.replace(/^(Mr\.|Mrs\.|Ms\.)\s*/, "").split(" ").filter(Boolean).map((part) => part.charAt(0)).slice(0, 2).join("")}</span>
          <div className="booking-identity">
            <SheetTitle className="booking-name">
              {res.guestName}
              {res.vip ? <Crown aria-label="VIP" className="arrival-vip" /> : null}
            </SheetTitle>
            <SheetDescription>{res.code} · {res.source}</SheetDescription>
          </div>
        </div>
        <div className="booking-meta-row">
        <span className={cn("bar-state", `bar-${state}`)}>
          <Icon aria-hidden="true" /> {meta.label}
        </span>
        <span className="booking-guest-count"><Users aria-hidden="true" />{res.guests} guest{res.guests > 1 ? "s" : ""}</span>
        </div>
      </header>

      <div className="booking-detail-scroll" tabIndex={0} aria-label="Booking details">
      <section className="booking-stay-section">
        <h3><CalendarDays aria-hidden="true" /> Stay details <span>{nightsLabel(res.nights)}</span></h3>
        <dl className="booking-date-range">
          <div><dt>Arrival</dt><dd>{fmtDay(res.arrivalDate)}</dd>{res.status === "expected" ? <span><Clock aria-hidden="true" />{res.expectedCheckIn}</span> : null}</div>
          <div><dt>Departure</dt><dd>{fmtDay(resEnd(res))}</dd><span><Clock aria-hidden="true" />{res.expectedCheckOut}</span></div>
        </dl>
        <dl className="booking-facts">
          <div><dt><BedDouble aria-hidden="true" /> Room</dt><dd>{room ? `${room.number} · ${room.type} · ${wingShort(room.floor)}` : `No room yet · ${res.roomType}`}</dd></div>
          <div><dt><Phone aria-hidden="true" /> Phone</dt><dd><bdi dir="ltr">{res.phone}</bdi></dd></div>
          <div><dt><Receipt aria-hidden="true" /> Payment</dt><dd>{res.payment === "Cash" ? "Pay at the hotel" : res.payment === "Company" ? "Company account" : "Card"}</dd></div>
        </dl>

      {room && open ? (
        <div className="booking-room-live">
          <span>Room {room.number} now</span>
          <StatusChip status={displayStatus(room, s.settings)} />
        </div>
      ) : null}
      </section>

      <section className="booking-price-section">
        <h3><Receipt aria-hidden="true" /> Rate breakdown</h3>
        <RateLines type={pricedType(res)} arrival={res.arrivalDate} nights={res.nights} />
        {upgraded ? <p className="muted-line"><ArrowUp aria-hidden="true" className="inline-icon" /> In a {res.roomType} room at the {pricedType(res)} rate (complimentary upgrade)</p> : null}
        <p className="folio-total"><span>Stay total</span><b>{fmtQar(total)}</b></p>
      </section>

      {res.notes || res.prefs?.length ? (
        <section className="booking-preferences">
          <h3><Crown aria-hidden="true" /> Guest preferences</h3>
          <div className="likes-box">
          {res.prefs?.length ? <strong><Crown aria-hidden="true" /> Returning guest · {res.stays} stays</strong> : null}
          {res.prefs?.length ? <span>{res.prefs.join(" · ")}</span> : null}
          {res.notes ? <span>Note: {res.notes}</span> : null}
        </div>
        </section>
      ) : null}

      {res.history?.length || res.followUps.length ? (
        <section className="booking-history">
          <h3><Clock aria-hidden="true" /> History</h3>
          <ul>
            {[...(res.history ?? []).map((h) => ({ at: h.at, by: h.by, text: h.text })), ...res.followUps.map((f) => ({ at: f.at, by: f.by, text: `Call · ${f.outcome.replace("_", " ")}${f.note ? ` · ${f.note}` : ""}` }))]
              .sort((a, b) => b.at - a.at)
              .map((h, i) => (
                <li key={i}>
                  <time>{fmtTime(h.at)}</time>
                  <span>{h.text}</span>
                  <small>{staffName(s, h.by)}</small>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
      </div>

      {open ? (
        <footer className="booking-action-footer">
          <div className="booking-actions">
          {arrivesNow ? (
            <Button className="booking-primary-action" variant="hmsPrimary" size="hmsMd" onClick={() => bookingUi.open({ kind: "checkin", id: res.id })}>
              <LogIn aria-hidden="true" /> Check in
            </Button>
          ) : null}
          {res.status === "checked_in" ? (
            <Button className="booking-primary-action" variant="hmsPrimary" size="hmsMd" onClick={() => bookingUi.open({ kind: "checkout", id: res.id })}>
              <LogOut aria-hidden="true" /> {resEnd(res) > DEMO_DATE ? "Check out early" : "Check out"}
            </Button>
          ) : null}
          <Button className="col-span-2" variant="hmsGhost" size="hmsMd" onClick={() => bookingUi.open({ kind: "change", id: res.id, proposal: {} })}>
            <Pencil aria-hidden="true" /> Edit booking
          </Button>
          {res.status === "expected" && !res.roomId && assignable.length ? (
            <SelectField
              aria-label="Place in a room"
              className="booking-assign"
              value=""
              placeholder="Place in a room…"
              onChange={(v) => {
                hms.updateReservation(res.id, { roomId: v }, actor, `Room ${v} assigned`);
                toast.success(`Room ${v} held for ${res.guestName}`, { duration: 2500 });
              }}
              options={assignable.map((r) => ({
                value: r.number,
                label: `${r.number} · ${wingShort(r.floor)}`,
                hint: res.arrivalDate <= DEMO_DATE ? (isReady(s, r) ? "ready" : "being prepared") : undefined,
              }))}
            />
          ) : null}
          </div>
          {res.status === "expected" ? (
            <Button className="booking-cancel-action" variant="hmsGhost" size="hmsMd" onClick={() => bookingUi.open({ kind: "cancel", id: res.id })}>
              <X aria-hidden="true" /> Cancel booking
            </Button>
          ) : null}
        </footer>
      ) : null}
    </div>
  );
}

