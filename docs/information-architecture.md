# Information architecture

How Marsa Dhahab organises people, places, work and status. The **sitemap** (`sitemap.md`) lists the screens; this file explains the structure behind them. The spec reference is `specs/riwaq-product-spec.md` §5–§8.

## 1. Two surfaces, split by job
| Surface | URL prefix | Device | Who | Mental model |
|---|---|---|---|---|
| Operations console | `/app/*` | Desktop | Manager, Front Office | "Watch the whole property, act on exceptions." |
| Field app | `/m/*` | Phone (glove-friendly) | Attendant, Engineer | "My next job, done right, in few taps." |

The mobile app is **mobile-native**, not a responsive copy of the console. Each persona gets its own bottom tabs (see `sitemap.md`).

## 2. Place hierarchy
```
Property  «دار المجلس» Dar Al Majlis (fictional)
└── Wing  (floors are presented as wings around courtyards)
    1 Marina Wing · 2 Lagoon Wing · 3 Palm Wing · 4 Dune Wing · 5 Oasis Wing   (same as the staff app, EmG38/hotel-hearth-ops)
    └── Room  N01–N20 per wing (type: Standard 01–12 · Deluxe 13–17 · Suite 18–20)
        └── Heritage assets  (material, sensitivity, "awaiting specialist approval")
```
Source of truth: `wings` and `buildSeed()` in `src/lib/demo-data.ts`.

## 3. Room status is several dimensions
Never merge these into one field (research finding, see `research/README.md`).

| Dimension | Values in code | Who changes it |
|---|---|---|
| Occupancy | `VACANT`, `OCCUPIED` | Front desk / PMS (simulated) |
| Housekeeping | `DIRTY → IN_PROGRESS ↔ PAUSED → CLEAN → INSPECTED` | Attendant; the AI photo inspection moves `CLEAN → INSPECTED` straight away (no supervisor since 2026-11-29) |
| Task type | `DEPARTURE`, `STAYOVER`, `RECLEAN`, `POST_REPAIR` | Assignment / failed inspection / closed work order |
| Service overlay | DND, queue guest (guest waiting) | Attendant / Front desk |
| Availability block | `OOO` (out of order), `OOS` (out of service) | Engineering / Manager |
| Accountability signal | `TOO_FAST`, `BULK_TICK`, `NO_START`, `OFFLINE_CONFLICT` | Detected automatically |
| Presence (occupied rooms) | `presence: { inside, since }` | Presence sensor (event engine). Informs service, never changes occupancy |
| Minibar | `minibar[]` lines (`restocked`), `minibarPosted` | Minibar trays; attendant restock on clean; Front Office posts to bill / auto on check-out |

The board shows one **derived** display status (`RoomStatus`): `READY`, `AWAITING_INSPECTION`, `CLEANING`, `DIRTY`, `DND`, `BLOCKED_OOO`, `BLOCKED_OOS`, `OCCUPIED` (labels, Arabic labels and icons in `statusMeta`).

**Ready rule:** vacant ∧ inspected ∧ no OOO/OOS ∧ no blocking work order. It is shown as **"Ready (internal)"** because no PMS confirms it.

## 4. Work objects
| Object | Lifecycle (code) | Created by | Seen on |
|---|---|---|---|
| Cleaning task (per room) | housekeeping states above | Assignment | `/m/rooms`, board, team |
| Checklist (zones) | items ticked with who + when | Template per task type | `/m/rooms/:id/checklist` |
| Inspection | AI photo inspection (`by: "ai"`, Ai Vision): score /100, points passed, who took the photo. The happy path always passes | Attendant's room photo | Room drawer, Team Progress, Reports, staff app (Eman's `/housekeeper/inspect/:roomId`) |
| Work order | `OPEN → ACCEPTED → IN_PROGRESS → RESOLVED → VERIFIED` (data kept; no dashboard page since 2026-11-18) | Anyone reports | `/m/work-orders` only; rooms still show OOO/OOS blocks |
| Incident / heritage report | reported → triaged (never auto-blocks) | Attendant | Room drawer |
| Escalation | derived from SLAs and anomalies (queue SLA, DND welfare) | System | Notification bell |
| Guest request | `pending → acknowledged → completed` (or `cancelled` by reception) | Front Desk | Front Desk page, bell (reception), the room attendant's phone alerts |
| Reservation | `expected → checked_in → checked_out` / `no_show` / `cancelled`; follow-ups and every change (dates, length, room, upgrade, check-in, check-out) kept in the booking's history | Front Desk | Front Desk calendar (`/app/front-desk`), `/app/reservations`, bell, room arrival on the board once a room is assigned today |
| Availability | Derived per night and room type: rooms with no booking and no block, minus bookings with no room yet; a stay needs one room free every night | Calendar (derived) | Calendar header (free per night), Free tonight tile, Check availability dialog |
| User | active / deactivated; starting PIN (staff app, replaced by their own at first sign-in) or temporary password (dashboard) | Manager | `/app/users`, staff app sign-in |
| Audit event | append-only | Every action | Event log dialog |

## 5. People and permissions
Roles in code: `ATTENDANT`, `MANAGER`, `FRONT_DESK` (shown as Front Office), `ENGINEER`. `ADMIN` was removed on 2026-11-29: the dashboard has two accounts, Manager and Front Office, and the Manager holds Users. `ENGINEER` stays in the data but is not offered on the Users page or the staff sign-in since 2026-11-18 (maintenance isn't in the staff app). Users are created on `/app/users`: staff-app jobs sign in with job → photo → PIN (PD-01), dashboard jobs with email. Desktop personas: Manager, Front Office. Mobile persona: Attendant. The spec's capability model (§6) is the target; the demo enforces only simple role checks client-side. Key rule not yet enforced: a supervisor must not approve their own cleaning (`decision-log.md`, known gaps).

## 6. Navigation principles
- The console opens on the Live Board. What needs someone now lives in the **notification bell** on every page (2026-11-18), not in a strip on the board.
- The Live Board rooms have two views of the same data (2026-11-29): **Wings** (default, tiles grouped by wing) and **Map** (one 3D view filling the card; glass wing buttons over its top; wing → glass wing drawer over the right of the map with every room, the rest of the resort never fades, hover lights the room on the model; room → camera in front of it → room drawer). Both open the same room drawer, and filters apply to both.
- Reception sees room status and sends requests; room details (checklist, timings, signals) are for the manager. There is no supervisor role since 2026-11-29: the AI photo inspection confirms rooms, and assignment, alerts and signals sit with the manager.
- Details open in drawers and dialogs, so the manager never loses the board.
- On the phone every screen has one primary action (64px footer button).
- Status is always colour + icon + words.

## 6a. Smart-resort event engine (2026-11-29)
One engine (`src/lib/smart-engine.ts`, `engineTick`, every 4 s while the dashboard is open, acting once per demo minute) produces every live signal, so all screens read the same state and the same event log:
- **Presence sensors** flip occupied rooms in/out; a guest leaving frees a stayover for service and may log minibar items.
- **Wristbands** (`bands`): shared, unnamed, docked at the staff entrance and paired to whoever signs in on the phone each shift. Tap in starts a room, tap out marks it clean and runs the AI photo inspection (`finishRoom`). Attendants work their list in `attendantQueue` order: guest waiting → guest asked from the room → manager rush → arrival time.
- **Guest QR page**: about every 9 demo minutes a guest sends a request (`source: "guest"`). Since 2026-12-01 most carry **items and quantities** from the same catalogue, prices and pictures as the guest page in the Marsa staff app (`src/lib/guest-services.ts`, `src/assets/guest/*.webp`): housekeeping items, in-room dining, something not working, front desk. Housekeeping, dining and repairs go to the room's attendant (she collects food from the kitchen and calls maintenance herself; there is no kitchen or maintenance screen). Front-desk asks (late checkout, taxi, wake-up) go to reception (`assignedTo: null`, `category: "front_office"`). Usually picked up in ~3 min; about one in four is slow, so the manager's bell shows it as late past its time (housekeeping 15 min, dining 35, repairs 30, front desk 10). On delivery, paid items post to the room's bill (`room.extras`, "first N free" counted per stay) and appear on the check-out bill. Staff never see prices. The attendant's side of this flow lives in the Marsa staff app (Eman's repo), not in this repo's `/m` app.
- **Autopilot** (`autopilot`): assigns unassigned rooms at once and rebalances every 15 min. An attendant is **behind** when their work left is ≥ 20 min (`BEHIND_MIN`) over the team average (`teamPace`). A rebalance moves one room from the person furthest behind to the lightest person who is not behind, only if the receiver stays under the behind line and still has less work than the giver, and the gap is ≥ 40 min (20 on "Rebalance now"). A room autopilot moved once is locked for the rest of the shift (no ping-pong). Hand moves set `pinned`; Undo restores the old owner and pins.
- **Predictions** (`predictReady`): ready time from the attendant's real queue and pace (`speedOf`), with a confidence %.
- **SOS** (`sos`): raised from a wristband (presenter key Alt+Shift+S on the dashboard), location = last tap.
Event types it writes: `BAND_TAP_IN/OUT`, `SENSOR_PRESENCE` (hidden from the staff timeline), `MINIBAR_TAKEN/RESTOCKED/POSTED`, `REQUEST_*`, `ROOM_ASSIGNED/REASSIGNED` by `autopilot`, `ROOM_RUSHED`, `SOS*`.

## 7. Data and persistence
- All state is one object in `localStorage` key `riwaq-demo-state-v1` (`src/lib/hms-store.ts`, `VERSION` bump resets old saves).
- Seed data: `src/lib/demo-data.ts`. "Restore sample data" in the account menu re-seeds.
- No server, no auth, no PMS. Anything that looks external is simulated and labelled.
