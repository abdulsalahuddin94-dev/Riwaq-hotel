# Sitemap

Every URL in the app, who it is for, and what lives on it. Routes are TanStack Start file routes in `src/routes/`; screen components live in `src/components/hms/`. **Update this file whenever you add, rename or remove a route or a major overlay.**

```mermaid
flowchart TD
  root["/ → /login (desktop) or /m/login (phone)"]
  root --> login
  root --> mlogin
  subgraph app["Desktop console /app/* (DesktopShell)"]
    board["/app/board · Live Board"]
    fd["/app/front-desk · Front Desk"]
    assign["/app/assign · Assignments"]
    team["/app/team · Team Progress"]
    reports["/app/reports · Reports"]
    users["/app/users · Users"]
  end
  login["/login · Desktop sign-in"]
  subgraph m["Phone app /m/* (MobileShell)"]
    mlogin["/m/login"]
    rooms["/m/rooms · Attendant: my rooms"]
    room["/m/rooms/:roomId · Room detail"]
    check["/m/rooms/:roomId/checklist · Checklist"]
    mwo["/m/work-orders · Engineer: jobs"]
    mwod["/m/work-orders/:woId · Job detail"]
    alerts["/m/alerts"]
    me["/m/me"]
  end
  rooms --> room --> check
  mwo --> mwod
```

Entry starts at sign-in. Switching desktop/phone also opens the destination sign-in screen. These are simulated client-side preview flows, not real authentication; existing workspace links remain directly accessible.

## Desktop console (`/app/*`)
Sidebar order as in `desktop-shell.tsx`. Personas: Manager (all pages, including Users) and Front Office (Front Desk only); switch in the account menu. There is no admin account since 2026-11-29. Every page has the **notification bell** (top right of the page heading; on the Live Board it sits on the welcome photo). Since 2026-11-18 the dashboard only covers what the staff app (EmG38/hotel-hearth-ops) also covers, so maintenance is not on the dashboard.

| URL | Screen (component) | Main persona | What it answers / does |
|---|---|---|---|
| `/app/board` | Live Board (`BoardPage`) | Manager | Welcome hero (readiness gauge, **Ask Ai**, bell), **morning briefing** card "Today at Marsa Dhahab" (arrivals, VIPs, rooms at risk, staff, DND welfare, weather), readiness ribbon (filters), rooms with a **Wings / Map** view switch, staff timeline. **Wings** (default): rooms grouped by wing (occupied tiles show the presence sensor: In / Out 42m), click a tile → **Room drawer**. **Map** (`resort-map-view.tsx`): the 3D resort model (`public/models/resort_map.glb`) filling the card (near top-down first view), glass wing buttons over its top; a wing → camera flies to it and a glass **wing drawer** over the right of the map lists its rooms (hover lights the room on the model); a room → camera stops in front of it and the same **Room drawer** opens without blur. |
| `/app/front-desk` | Front Desk (`front-desk-calendar.tsx` `FrontDeskPage`) | Front Desk | Two views of the same bookings, switched by **Calendar \| List** tabs (`?view=list`; the List tab shows the follow-up count). Shared header: Guest waiting, **Check availability**, **New booking**. **Calendar view = booking calendar (tape chart)**: today strip (arrivals, departures, in house, free tonight by type, occupancy; each tile filters the calendar), 7–14 nights (as many as fit) × rooms grouped by wing with each room's live status, a **No room yet** lane, free rooms per night in the header. Drag across empty nights to book, drag a booking to move dates or room, drag its end to extend or shorten; every change opens a confirmation. Calendar toolbar: **date navigator** (earlier · Today · later segmented control, plus a range button that opens a calendar popover with quick jumps: today, tomorrow, this weekend, in a week, next month), search guest/code/room, search guest/code/room, wing and type filters . Under both views: guests waiting, **requests to housekeeping** (Room QR tag), **Arrivals today** predictions, **Minibar charges** (`ReceptionPanels` in `desktop-pages.tsx`). |
| `/app/reservations` | Redirect → `/app/front-desk?view=list` (merged 2026-12-01) | Front Desk | Old links and bookmarks open the Front Desk **List view** (`BookingsList` in `reservations-page.tsx`): List view of bookings: Follow up, Arriving today, Next 7 days, Checked in & closed. assign a room on the day; check in (ID, payment, keys); **Calendar** switches to the Calendar view with that booking in focus; **Follow up** for guests not arrived 30 min after their time (log call: still coming + new time, no answer, cancelled, no-show). Sidebar count + bell reminder. |
| `/app/assign` | Assignments (`AssignPage`) | Manager | One publish state (green "Published" pill, or amber "Changes not published" + Publish changes). **Autopilot** bar: on/pause, Rebalance now, one summary line that opens the feed of moves with Undo. Room-colour legend. Unassigned pool shrinks to one line when empty (still a drop target). Attendant cards: "On track" / "N min behind" pill, "N rooms left · N% of a shift". Drag rooms between attendants (a hand move pins the room so autopilot leaves it). |
| `/app/team` | Team Progress (`TeamPage`) | Manager | Each attendant's rooms done, **live wristband line** ("Room 214 · cleaning 18 min", "Heading to Room 501", SOS) with band number, average AI score, the AI photo inspection panel (rooms inspected, avg score, latest inspections), accountability signals. Opens **Staff day** dialog. |
| `/app/reports` | Reports (`ReportsPage` → `ReportsContent`) | Manager | Wing filter; 4 figures (Ready, Rooms cleaned, Avg clean time, Guest requests on time); 4 charts (Room status, Rooms cleaned per hour, Clean time by housekeeper, What guests asked for today); exports Rooms today, Housekeepers, Guest requests; PNG/CSV per chart; Print. |
| `/app/users` | Users (`users-page.tsx`) | Manager | Create, edit, deactivate/reactivate team members; photo (upload or camera, optional; shown on staff sign-in), job, shift, phone or work email. Team members shown as cards. Housekeepers get a 4-digit starting PIN the manager types (default 0000) and choose their own at their first staff-app sign-in; Reset PIN returns them to 0000. Dashboard jobs get a one-time temporary password. |
| `/app/escalations`, `/app/work-orders`, `/app/settings` | redirect to `/app/board` | — | Removed 2026-11-18 (bell replaces Escalations; maintenance isn't in the staff app; Settings held only read-only property info, wing room counts are on the Live Board). Kept as redirects so old links don't break. |
| `/login` | Desktop sign-in (`DesktopLoginPage`) | All | Split screen: courtyard illustration + night form (no real auth). |

**Overlays on desktop** (not URLs): **SOS banner** on top of every page while a wristband SOS is open (Call · Send security · Resolved; presenter drill key Alt+Shift+S), **Ask Ai assistant** side panel (Manager; `smart-panels.tsx`), Notification bell popover (`notifications.tsx`; also SOS, at-risk arrivals with **Fix**, DND welfare checks for Front Office), Room drawer (`room-drawer.tsx`: readiness, sensor line (presence, last wristband tap, predicted ready time), Guest likes (saved preferences), Minibar sensors (taken today, QAR, Post to bill), AI photo inspection state (score, points passed, who took the photo), facts, actions, AI inspections + Timeline tabs; no attendant checklist since 2026-11-18; Front Desk sees only readiness, supervisor check, occupancy/arrival/open requests and Check in / Check out / Send request), Send request, Queue guest, Staff day, Event log, Report preview (`desktop-dialogs.tsx`), Create/Edit user + one-time PIN (`users-page.tsx`), Booking panel, New booking, Check availability, Change booking (dates, length, room, upgrade), Check in, Check out (folio), Cancel (`booking-dialogs.tsx`), Follow-up call (`reservations-page.tsx`), Account menu (account switch, restore sample data).

**Map tracking overlay (`/app/board`):** Track housekeepers opens a locked north-up view framed on the rooms themselves, with small simulated named arrows and a selectable portrait/status list. Camera gestures, zoom and room/wing flights are disabled until Exit housekeeper view or Escape. No new route or GPS connection.

## Phone app (`/m/*`)
Shown inside a generic Android phone frame (shared hotel devices). Bottom tab dock depends on persona (`mobile-shell.tsx`): Attendant = Rooms · Alerts · Me; Engineer = Jobs · Alerts · Me. Language: English default, Arabic RTL via the EN / ع switch (one language per screen).

| URL | Screen (component) | Persona | What it does |
|---|---|---|---|
| `/m/login` | `MobileLoginPage` | All | Picture-first: pick job (Housekeeping) → tap your face → PIN. People created on `/app/users` appear here and must use their PIN (a starting PIN leads to "Choose your own PIN", entered twice); deactivated people don't appear. Full-screen (no tabs). |
| `/m/rooms` | `MobileRoomsPage` | Attendant | My shift: assigned rooms in priority order (queue guests first). |
| `/m/rooms/:roomId` | `MobileRoomDetailPage` | Attendant | Full-bleed room hero that collapses on scroll; room info, heritage notices, start / pause / report issue / DND. |
| `/m/rooms/:roomId/checklist` | `MobileChecklistPage` | Attendant | Zone-by-zone checklist with meter; finish → AI photo inspection passes the room → Ready (internal). |
| `/m/work-orders` | `MobileWorkOrdersPage` | Engineer | My jobs. |
| `/m/work-orders/:woId` | `MobileWorkOrderDetailPage` | Engineer | Accept, work, resolve a job. |
| `/m/alerts` | `MobileAlertsPage` | All | Notifications for the current persona. The attendant sees reception requests for their rooms with **On my way** / **Done**. |
| `/m/me` | `MobileMePage` | All | Profile, shift, switch account. |

`/m/inspections`, `/m/inspections/:roomId` and `/m/floor` were removed 2026-11-29: there is no supervisor; the AI photo inspection replaces them.

File-name note: `rooms_.$roomId.tsx` uses the trailing `_` to **un-nest** the route from `/m/rooms` (separate page, not a child). See `src/routes/README.md`.
