# Changelog

## 2026-12-08 · Closer, livelier housekeeper view · @abdulsalahuddin94-dev
- **What:** The housekeeper view now frames the rooms themselves instead of the whole resort rectangle and fills the frame with them, so the resort no longer sits small in the middle of a wide stage. Navigation arrows shrank from 40px to 22px and gained a soft position halo and a tighter name pill, like a phone navigation cursor. Each arrow keeps its own bearing instead of every stationary one facing the same way, and a stationary attendant now turns slowly around their room so no arrow looks frozen. Walking is one constant slow stroll (1.4 m/s, 12–150 s per hop) instead of a fixed 45 s. The housekeeper panel no longer covers a name pill: the tracking camera now keeps the rooms inside the free area left of the panel, the same inset the wing drawer already uses.
- **Why:** Abdul: the view had to be closer, the arrows smaller and more like the mobile navigation arrow, and the arrows must not all point the same way or sit still. The panel covering a name came out of the browser check of the new framing.
- **Decisions:** Presentation only — positions, headings and the slow turn stay simulated from wristband/queue data, reduced motion still freezes every arrow, and no room or staff state changes. The frame and pace rules have focused tests.
- **Checks:** Seven focused tests pass (lock policy, slow pace, hop duration, stationary and reduced-motion markers, idle turn, heading spread, closer frame). The browser confirmed the closer view, the small haloed arrows, 8 arrows with 8 different bearings, a slow drift of ~12px over 8 s, no arrow under the housekeeper panel (0 of 8) and no page errors.
- **PR:** — (PR/merge tooling unavailable in this sandbox; saved via the connected repository).

## 2026-12-08 · Locked housekeeper tracking view · @abdulsalahuddin94-dev
- **What:** Added Track housekeepers to the resort map: a fixed north-up overview, named navigation arrows, selectable portrait/status list and Exit housekeeper view. Rotation, pan, zoom and room/wing flights are disabled during tracking; Escape exits. Walking arrows interpolate toward their queued room; other activity states stay stationary, including all arrows with reduced motion.
- **Why:** Owner requested moving housekeeper arrows like navigation maps in an upper view, with camera movement locked.
- **Decisions:** Presentation only, based on existing simulated wristband/queue data and explicitly labelled simulated. No GPS, external map service, backend or operational-state changes. Pure lock and movement rules have focused tests.
- **Checks:** Five focused tests pass; browser screenshot confirms the real model, named arrows and simulated staff list. Full selection/exit and phone walkthrough were not completed because software 3D rendering timed out; real-device smoothness remains unverified. Impeccable/Intent skills are unavailable in this environment.
- **PR:** — (PR/merge tooling unavailable in this sandbox; saved via the connected repository).

## 2026-12-01 · No in-room dining · @abdulsalahuddin94-dev
- **What:** In-room dining is no longer offered: "Send a request to housekeeping" shows Housekeeping and Something not working only, the demo's dining requests became housekeeping items, and the QR simulation sends blanket + water and a TV repair instead of food. `VERSION` 16. In the Marsa staff app the guest page drops In-room dining and the housekeeper's centre button is now **Up next** (opens the AI's next room) instead of QR Scan, because the wristband tap already identifies the room.
- **Why:** Abdul: remove In-room dining from the guest page; with the wristband the QR scan no longer makes sense.
- **Decisions:** Decision log row added. The dining items stay in the shared catalogue (unused) so old saved requests still show their names.
- **PR:** #48

## 2026-12-01 · Readiness donut below banner actions · @abdulsalahuddin94-dev
- **What:** Moved the Live Board readiness donut beneath Ask Ai and the notification bell in the right-hand banner column, with the greeting on the left and a narrow-screen stacking layout.
- **Why:** Owner requested the donut below the two buttons instead of beside them.
- **Decisions:** Presentation only; readiness calculations, colors, controls and shared Card tokens unchanged.
- **PR:** — (PR/merge tooling unavailable in this sandbox; saved via the connected repository).

## 2026-12-01 · Marsa Dhahab's own system · @abdulsalahuddin94-dev
- **What:** Removed vendor credits from desktop sign-in, sidebar and staff app. Assistant now reads **Ask Ai**, inspection actor **Ai Vision**, assignment actor **Ai Autopilot**. Mobile browser titles, root/sign-in metadata, browser icon and PNG report attribution use Marsa Dhahab only.
- **Why:** Owner wants the system presented as Marsa Dhahab's own, not a white-label supplier product.
- **Decisions:** **Supersedes PD-05**, explicitly confirmed by the owner after the protected-decision explanation. Updated primary spec, protected decision, decision log, design docs, sitemap and IA. Internal storage/font identifiers and simulation labels remain unchanged; no data reset or backend added.
- **PR:** — (PR/merge tooling unavailable in this sandbox; changes saved via the connected repository).

## 2026-12-01 · Portraits in the team rows · @abdulsalahuddin94-dev
- **What:** The **Housekeeper progress** table on the Live Board and the **Assign** columns now show each person's portrait instead of the initials badge. Both use the existing design-system `StaffAvatar` (uploaded photo → sample portrait → illustrated SVG if the image fails), so the same face a person has on the Users page, the sidebar and the staff phone sign-in grid now appears in their row. The badge keeps its 32px round size, so row heights and the table grid are unchanged.
- **Why:** Abdul: "add there photos" — the team member column was the one place in the dashboard that still showed letters instead of the person's picture.
- **Decisions:** None new. PD-10 kept: no new component, `StaffAvatar` reused. PD-11 kept: only the `.staff-cell .staff-avatar` size rule added, no new radius, border or shadow.
- **PR:** — (no PR tooling available in this sandbox; merged to main by the owner)

## 2026-12-01 · Every kind of guest request shows on the dashboard · @abdulsalahuddin94-dev
- **What:** The demo now has one of every request the guest room page offers, each where it belongs: housekeeping items, in-room dining, a repair (AC), a front-desk ask (taxi) and a **guest emergency**. The emergency is new: request type `emergency`, routed to the manager and security (never housekeeping). It sits on top of both notification bells in red ("Guest emergency · Room N · security on the way") and on top of the Front Desk list, with **Send security** → **Handled**. The Front Desk card is renamed **Guest requests**, since it now holds every kind. `VERSION` 15.
- **Why:** Abdul: everything a guest can send from the room page should show on the dashboard in some way, for the demo.
- **Decisions:** Decision log row added. Status stays icon + words + colour. The dashboard and the Marsa staff app keep separate demo data (no backend, PD-06), so a request placed live on the Marsa guest page is not copied here; the dashboard shows the same kinds from its own demo data.
- **PR:** #46

## 2026-12-01 · Simpler reports, request dialog with items, Housekeeper, starting PIN, user cards · @abdulsalahuddin94-dev
- **What:** **Send a request to housekeeping** (Front Desk, room drawer) now uses the guest-page catalogue: pick Housekeeping / In-room dining / Something not working, then items with their picture, price label and a −/+ count (design-system `NumberField`); the line under it says what goes on the room bill. The request carries the items, so the housekeeper and every desk list show the same thing as a QR request. **In-room food is Included** (no price; same change in the Marsa app), so food never reaches the bill; the seeded delivered request is now a bathrobe (QAR 120) and two more delivered requests were added. **Reports** cut to 4 key figures (Ready, Rooms cleaned, Avg clean time, Guest requests on time) and 4 charts (Room status, Rooms cleaned per hour, Clean time by housekeeper, What guests asked for today with item pictures); removed the period switch, AI pass-rate trend, N-day trend, most-skipped items and AI score by housekeeper; exports are Rooms today, Housekeepers, Guest requests. **Room Attendant → Housekeeper** everywhere on the dashboard (job name, filters, drawer, hints). **Users**: team members are cards (photo, name, job, where they sign in, shift, status, actions). New housekeepers get a simple **starting PIN** the manager types (default 0000, e.g. 1234), marked "Chooses PIN at first sign-in"; on the staff app they enter it and then choose their own PIN (entered twice); Reset PIN puts them back on 0000. `VERSION` 14.
- **Why:** Abdul: update the request dialog and the dashboard data for the new guest-request details, simplify the reports, starting PIN of 4 digits then a new PIN at first mobile sign-in (to match the mobile app), call the job Housekeeper as in the mobile app, team members as cards, and in-room food included.
- **Decisions:** Decision log rows added. PD-01 kept (job → photo → 4-digit PIN; the first sign-in adds one "choose your PIN" step). PD-10/PD-11 kept: `Card` (inset), `NumberField`, `TextField`, `SelectField`, `Button`, spacing tokens. Front Office still gets a temporary password for the dashboard.
- **PR:** #45
## 2026-12-01 · Live Board always opens on Wings · @abdulsalahuddin94-dev
- **What:** Rooms by wing always opens on **Wings**. The browser no longer remembers Map as the last view (`riwaq-board-view` storage dropped); Map stays the second option of the switch.
- **Why:** Abdul: he doesn't want the Map as the first thing he sees when he opens the board; Wings should be the default.
- **Decisions:** Decision log row added. No UI change.
- **PR:** #44

## 2026-12-01 · Guest requests: desk side only · @abdulsalahuddin94-dev
- **What:** Removed the Guest requests card from this repo's staff phone app (`/m/rooms`) and its styles. The housekeeper's side of guest requests lives in the Marsa staff app (Eman's repo), which now shows them as one collapsed row with item pictures that opens a bottom sheet. Everything on the dashboard stays: Front Desk request list with items and pictures, front-desk Done, check-out bill extras, manager late alerts.
- **Why:** Abdul: forget the mobile app in this repo, he meant the mobile app in Eman's repo only.
- **Decisions:** None new. IA note updated.
- **PR:** #43

## 2026-12-01 · Guest requests with items, pictures and the room bill · @abdulsalahuddin94-dev
- **What:** Guest requests from the in-room QR page now carry items and quantities from the same catalogue, prices and pictures as the guest page in the Marsa staff app (new `src/lib/guest-services.ts`, 22 product pictures in `src/assets/guest/`). **Housekeeper phone** (`/m/rooms`): new **Guest requests** card above the room list on My Rooms: room, minutes ago, New / On the way / Late, each item with its picture and × quantity, the guest's note, "Pick up from the kitchen" / "Call maintenance" hints, one button On my way → Delivered; no prices. Phone alerts use the item names too. **Front Desk**: "Requests to housekeeping" shows the items with small pictures, "N min late", and front-desk asks (late checkout, taxi, wake-up) with a **Done** button; the reception bell lists new front-desk asks. **Check-out**: paid items delivered during the stay are on the bill ("Room request · 1 × Chicken machboos … QAR 85") and in the total. **Manager bell**: a request past its time (housekeeping 15 min, dining 35, repairs 30, front desk 10) shows as late with who has it. Room drawer lists open requests by item. Engine: the QR simulation now sends item baskets (towels and water, club sandwich, pillow and slippers, AC, late checkout, coffee and fruit, toiletries and bathrobe, taxi), about one in four is picked up late, and delivery posts paid items to `room.extras`. `VERSION` 13.
- **Why:** Abdul asked to reflect the guest-request flow built in Eman's app in his housekeeping app and dashboard, with the same pictures so both stay consistent.
- **Decisions:** Decision log row added; IA updated. No kitchen or maintenance screen (owner). PD-10/PD-11 kept: `Card`, `Button`, spacing and radius tokens; status always icon or word plus colour.
- **PR:** #42

## 2026-12-01 · Map: real water, stone texture and corner shadows in close views · @abdulsalahuddin94-dev
- **What:** Fixed a bug from PR #40: the colour and relief adjustments ran once per mesh instead of once per material, so shared materials were greyed out and flattened many times over. That is why the plaster, water and textures looked unreal. Each material is now adjusted once. Then: the sea has a deep teal body, Fresnel sky reflection and two ripple layers drifting in different directions; pools get animated caustics (the light network on the floor) and stronger ripples; stone, plaster, paving, wood and lawns show their normal-map relief (×1.8) and plaster sits a shade under paper-white; exposure is back to 1.0 so whites keep their texture. Screen-space ambient occlusion (GTAO) adds soft contact shadows under arches, eaves and crenellations in wing and room views (off in the overview to keep it fast). Shadow map 4096 for crisper close-up shadows. Poster re-rendered.
- **Why:** Abdul: the details, water and textures looked not realistic at all in close views.
- **Decisions:** No new UI. PD-10/PD-11 untouched.
- **PR:** #41

## 2026-12-01 · Map: full-screen 3D with glass controls, top-down start, more realistic look · @abdulsalahuddin94-dev
- **What:** The 3D map now fills the whole Map card (screen height minus the header). The wing buttons float over the top of the map as glass pills, and the wing drawer floats over its right side as a glass panel (new `Card tone="glass"` with `--glass-bg/-border/-blur/-shadow` tokens). While the drawer is open the picture eases left by half its width (camera view offset), and wings and rooms are framed inside the part that is still visible. The first view is near top-down again (22°, north up), and the poster was re-rendered to match. Picking a wing no longer fades or hides the rest of the resort, and clicking a room of another wing on the model switches to that wing. Rendering is less cartoonish: AgX tone mapping, a higher whiter afternoon sun with a sky-blue fill, multisampled antialiasing, soft leaf edges (alpha to coverage), calmer grass, leaf and playground colours, world-space grain on sand and lawns, mipmapped sea ripples (no more stripes), softer lamps and bloom, and a light grade pass (contrast, a touch less saturation, vignette).
- **Why:** Abdul wanted the wing drawer and wing names over the map with transparency so the 3D view takes most of the screen, the map shifted a little left so wings and rooms stay visible, the first view at the angle of his screenshot, nothing on the map fading when a wing is picked, and better, more realistic graphics.
- **Decisions:** Decision log row added. PD-10/PD-11 kept: the glass look is a new Card tone with tokens, not ad-hoc styles; `Button`, `StatusChip`.
- **PR:** #40

## 2026-12-01 · Map: the 3D view is the main view, wings above, wing drawer beside · @abdulsalahuddin94-dev
- **What:** The Live Board Map is now one large, centred 3D view (74vh, full width of the card), seen from the south at 56° so the resort fills a landscape frame. Nothing is drawn over the model except the room being looked at. Above it, one button per wing ("All wings", then each wing with "N to do" / "Ready" / SOS). Picking a wing (button or the model) flies the camera to it and opens the **wing drawer** beside the map: status counts, every room of the wing (number, status, attendant or live line), attendants here. Hovering a row lights that room on the model and shows its label; clicking it flies the camera to the front of the room and opens the room drawer without blur. The old side panel, wing markers and per-room labels on the map are gone. The overview camera now frames by height, so the poster (`public/maps/resort-overview.webp`, 2400×1000) matches the live first frame at any width.
- **Why:** Abdul wanted the 3D map as the main view, big and centred, wings lined up above it, a side drawer with the wing's rooms that highlights rooms on the map on hover, and nothing cluttering the view itself.
- **Decisions:** Decision log row added. PD-10/PD-11 kept: `Card` (inset, media tone), `Button`, `StatusChip`, tokens.
- **PR:** #39

## 2026-12-01 · Map back to 3D (portrait, north up), lighter labels, drawer without blur · @abdulsalahuddin94-dev
- **What:** The Live Board Map is 3D again from the first frame: a slightly tilted (22°), north-up overview of the whole resort in the portrait stage. While the model downloads, a poster of that exact first frame (`public/maps/resort-overview.webp`, rendered by the engine) stands in with the wing markers already clickable, then cross-fades to the live model. The flat 2D map, its pan/zoom and the 2D picture are removed. Wing markers, the top bar, hint, loading pill and zoom buttons are now light glass pills that match the page (white, hairline border, soft shadow), with readable "N to do" (amber) / "Ready" (green) tags. Zoom buttons drive the 3D camera. Opening a room from the map opens the room drawer with a clear backdrop (new `overlay="clear"` on `SheetContent`, `openRoom(n, { overlay: "clear" })`), so the camera's move to the room stays visible next to the drawer. `scripts/capture-resort-overview.cjs` replaces the 2D capture script and regenerates `layout.ts` (wing marker spots, home framing).
- **Why:** Abdul: "رجعها تاني 3d… خليها 3d لكن رأسي"; the map's UI looked ugly; the drawer's blur hid the zoom onto the room.
- **Decisions:** Decision log row added (supersedes the 2D-first row from earlier today). PD-10/PD-11 kept: `Sheet` gained an option instead of a second drawer; `Card`, `Button`, `StatusChip`, tokens.
- **PR:** #38

## 2026-12-01 · Map fits its frame, smooth 2D → 3D, camera in front of the room · @abdulsalahuddin94-dev
- **What:** The map stage now has the picture's own portrait shape (`aspect-ratio`), so the 2D map fills it edge to edge and can't be panned past its edges; the side panel takes the rest of the width and lays its sections out in columns. The 3D model now sits under the 2D map the whole time (paused, drawn once): opening a wing first lines the 3D camera up with exactly what the 2D map shows (same centre and zoom, straight down), the 2D map fades out over that identical picture, then the camera tilts into the wing; "All wings" flies back overhead and the 2D map fades back in. Picking a room (on the 2D map, in 3D or in the side panel) flies the camera to just in front of that room's facade, then opens the room drawer; the bar shows "Room 511" with a button back to the wing. The 2D picture is now rendered through the live 3D pipeline (same lights, fog and bloom), so the cross-fade shows no change in colour. Room labels outside the 3D view are hidden instead of piling up at the edges. Fixed hidden wing outlines catching clicks over the 3D view.
- **Why:** Abdul: no unexplained desert strips left and right of the map; when he picks a room, the last move should land in front of it; clicking a wing sometimes swapped the picture abruptly, so load the 3D under the 2D for a smooth transition.
- **Decisions:** Engine: `focusRoom`, `flyOverhead`, `snapOverhead(view)`, `paused`, `renderOnce`. Rooms face their model's local −Z. PD-10/PD-11 kept (Card, Button, tokens).
- **PR:** #36

## 2026-12-01 · Live Board Map: instant 2D map, 3D per wing, calmer labels · @abdulsalahuddin94-dev
- **What:** The Live Board "3D Map" view is now **Map**. It opens as a flat top-down 2D map (pre-rendered picture of the Blender model, `public/maps/resort-topdown.webp`, north up, portrait) with SVG wing outlines and one marker per wing ("N to do" / "Ready", SOS tag). Pan by dragging; zoom with +/- buttons, Ctrl/⌘ + scroll or double-click; from 2.4× zoom room chips (status icon + number, attendant initials) replace the wing markers. Picking a wing fades into the 3D model, camera at an angle on that wing; Esc or "All wings" goes back. The model is fetched and its shaders compiled in the background while the 2D map is open. New side panel Card next to the map: SOS, each wing's work left as `StatusChip`s, attendants on shift; in a wing: status counts, rooms that need work with their attendant, attendants here. Engine lighter: ambient occlusion pass removed, shadow map 2048. New `src/lib/resort-map/layout.ts` (wing outlines, room positions) and `scripts/capture-resort-topdown.cjs` to re-render the 2D picture and layout after a Blender change.
- **Why:** Abdul: the 3D map sat blank for a while on first open, and once loaded everything on it was crowded; he wanted a Google-Maps-style 2D map first, switching to angled 3D when a wing is chosen, and somewhere for the data the map can't show.
- **Decisions:** Decision log row added. 2D map visible in under 50 ms (headless test); 3D loads behind it. Separate staff pins and status key removed from the map (initials on the room chip, details in the side panel). PD-10/PD-11 kept: `Card` (inset, media tone), `Button`, `StatusChip`, spacing tokens. Status always icon + words.
- **PR:** #35

## 2026-12-01 · Simpler Assignment Board, autopilot stops bouncing rooms · @abdulsalahuddin94-dev
- **What:** Autopilot rebalancing (`smart-engine.ts`): a room it moved once is locked for the rest of the shift; it only moves to someone who is not behind and won't become behind; after the move the receiver still has less work than the giver. New `teamPace` / `BEHIND_MIN` (20 min over the team average). Assignment Board (`desktop-pages.tsx`, `smart-panels.tsx`): autopilot is one bar with a summary line ("9 rooms placed or moved today · last at 12:00…") that opens the feed; empty Unassigned pool shrinks to one line (still a drop target); attendant cards show "On track" / "N min behind" pills and "N rooms left · N% of a shift" instead of 10.2 / 16 and per-room 0.5; room chips get their status icon plus a `StatusChip` legend; one publish state (green pill, or amber pill + Publish changes). `VERSION` 12 so the old ping-pong log is reseeded.
- **Why:** Abdul found the page complicated. Room 419 moved four times in an hour between Tariq and Nora; the log took half the page; credit numbers and border colours had no explanation; disabled Publish + "published" said the same thing twice.
- **Decisions:** Autopilot rule in `docs/decision-log.md` and IA. PD-10/PD-11 kept: Collapsible, Button, Card, StatusChip only, spacing tokens. Verified in a headless browser over a 90-minute demo run: no room moved twice.
- **PR:** #34

## 2026-12-01 · Softer card shadow · @abdulsalahuddin94-dev
- **What:** Lowered the one `--card-shadow` token to `0 1px 2px rgb(20 35 63/.03), 0 2px 6px rgb(20 35 63/.03)` (was .04 + 0 4px 12px .06). Every Card changes with it; nothing else touched.
- **Why:** Abdul: "قلل شوية الشادو، خلي الدرجة دي هي الأستاندارد", pointing at the housekeeping status bar.
- **Decisions:** Within PD-11 (token value change only). `docs/design-system.md` §5 updated.
- **PR:** #33

## 2026-12-01 · Single Edit booking action · @abdulsalahuddin94-dev
- **What:** Combined the booking drawer's Change dates / Extend or shorten and Move or upgrade buttons into one full-width Edit booking button with the shared pencil icon.
- **Why:** The owner requested one CTA for editing a booking instead of two buttons opening the same form.
- **Decisions:** Reuses the existing combined dates, nights, room and upgrade form; no booking rules or calculations changed.
- **PR:** Not opened from the Lovable session.

## 2026-12-01 · Refined booking side drawer · @abdulsalahuddin94-dev
- **What:** Reorganized the booking drawer into a fixed guest identity header, scrolling stay details/rates/preferences/history, and a fixed action footer. Added guest initials, clear date columns, quiet fact rows, a sky-tinted total, and aligned shared controls.
- **Why:** The owner requested a more polished drawer; the screenshot showed dense information and randomly wrapping actions.
- **Decisions:** Presentation only; existing booking amounts, assignment, check-in/out and change/cancel behavior are unchanged. Room drawers and wing photography are untouched.
- **Checks:** Preview build OK, existing entry tests 2/2 passing; browser checks at 1803px and 390px verified all four action dialogs, room assignment readback, fixed footer, close control and no horizontal overflow or runtime errors. Impeccable/Intent skills were not installed in this environment; visual and accessibility checks were performed directly.
- **PR:** Not opened from the Lovable session; branch/PR merging is unavailable here. Restored this entry after a concurrent repository update, preserving the incoming PD-11 entry and all other repository changes.

## 2026-12-01 · One set of layout tokens and one Card (PD-11) · @abdulsalahuddin94-dev
- **What:** New design tokens at the end of `src/styles.css`: spacing `--space-1` 8, `--space-2` 16, `--space-3` 32 (`--space-half` 4 only for tight inline gaps), radius `--radius-card` 24 / `--radius-inset` 16 / `--radius-control` 12 / `--radius-pill`, one card border (`--card-border-width`, `--card-border-color`) and one `--card-shadow`. `src/components/ui/card.tsx` is now the one `Card` (`.ds-card`; `variant` surface/inset, `padding` md/none/sm/lg, `tone` media, `asChild`). Every desktop card now uses it: welcome hero, briefing, readiness ribbon, Rooms by wing and its filters, staff timeline, Front Desk KPI band, booking calendar and wing groups, the four reception cards, bookings list and summary tiles, Team tables and AI tiles, accountability signals, Assignment pool and columns, autopilot, Reports stat row and charts, Users table, room drawer AI check, minibar, guest likes and inspection history. Page padding 32, 16 between cards, 16 inside cards. Card states (over target, selected, AI pass/fail) change only the border colour; the double "border + hairline ring" and the `!important` rings are gone. Legacy `--r-*`, `--lift-1`, `--hairline` now alias the tokens.
- **Why:** Abdul: "ثبت المساحات 8 و 16 و 32، ثبت البوردر رديس و ثبت الكارد شادو … مش احنا اتفقنا على Design system". The audit found 13 different card looks (radius 12/16/20/24, border vs hairline vs both, three shadows).
- **Decisions:** New **PD-11** (protected, extends PD-10): only tokens for spacing and card surfaces, one `Card` for every surface. 4px kept only for tight inline gaps (title ↔ subtitle, inside chips). Room tiles, booking bars and status chips are not cards and keep their own component shapes. The staff phone app is not converted yet. Written into `CLAUDE.md`, `AGENTS.md`, `docs/protected-decisions.md`, `docs/design-system.md` §5 and the decision log.
- **PR:** #32

## 2026-12-01 · Rounder corners on the Front Desk · @abdulsalahuddin94-dev
- **What:** Lifted every corner on the Front Desk: the four reception cards 8px → 24px, the metrics strip and the booking calendar 8px → 20px, each wing group 12px → 20px, room tiles 12px → 16px, booking bars and the today marker to full pills, and the small room and type tags to 10–12px. Radii now come from the shared tokens.
- **Why:** The owner asked for the corners to be much more rounded, matching the soft reference card he shared.
- **Decisions:** Presentation only; no data, status, action or scroll behaviour changed. Verified in the browser: cards 24px, calendar and wing groups 20px, bars 999px, and the four card bodies still scroll independently.
- **PR:** Not opened from the Lovable session.

## 2026-12-01 · Four aligned Front Desk reception cards · @abdulsalahuddin94-dev
- **What:** Arranged waiting guests, housekeeping requests, arrivals and minibar in four equal-height cards with fixed headers and independent keyboard-accessible scrolling; narrow screens use two or one columns.
- **Why:** The owner found the unframed bottom section random and explicitly requested four side-by-side cards.
- **Decisions:** Presentation only; empty cards stay visible and existing actions and operational rules remain unchanged.
- **PR:** Not opened from the Lovable session.

## 2026-12-01 · Clearer Front Desk reception layout · @abdulsalahuddin94-dev
- **What:** Replaced four cramped reception cards with two-column unframed sections, aligned headers, readable wrapping details, stable action columns and shared Button controls.
- **Why:** The screenshot showed squeezed request titles, truncated notes and uneven sections.
- **Decisions:** Presentation only; guest waiting, request status, arrival predictions and minibar posting behavior remain unchanged.
- **PR:** Not opened from the Lovable session.

What changed, **who** changed it, and **why**. Newest first. Every merge into `main` adds an entry (Claude does this automatically; see `docs/workflow.md`).

Entry format:

```
## 2026-12-01 · Front Desk calendar soft scheduler look · @abdulsalahuddin94-dev
- What: wing groups become separate rounded cards, grey rounded day header, 60px rows with room-type tag pills, pastel outlined booking pills with centered names.
- Why: match the reference scheduler the owner shared.
- Decisions: presentation only; status still icon + label + colour.

## YYYY-MM-DD · <short title> · @<github-login>
- **What:** the change, in plain words (screens/files touched).
- **Why:** the reason or the request behind it. Link a decision if there is one.
- **Decisions:** any choice made along the way (also add it to docs/decision-log.md). "None" if none.
- **PR:** #<number>
```

Use `@<login>` of the person who asked for the change, even when Claude wrote the code. Lovable edits made directly in the Lovable editor appear as `gpt-engineer-app[bot]` in git; add an entry for them the next time you work, if they matter.

---

## 2026-12-01 · Reservations merged into Front Desk (Calendar | List) · @abdulsalahuddin94-dev
- **What:** Front Desk is now one page with **Calendar | List** tabs (design-system `ui/tabs`, `.ds-tabs`). Calendar = the tape chart with its KPI band; List = the former Reservations page (Follow up, Arriving today, Next 7 days, Checked in & closed, assign room, check in, follow-up calls). Guest waiting, Check availability and New booking sit once in the shared header. The List tab and the sidebar Front Desk item show the follow-up count; the bell's "Open booking" opens the List view. "Calendar" on a booking switches to the Calendar view with it in focus. The Reservations sidebar item is gone and `/app/reservations` redirects to `/app/front-desk?view=list`. Files: `front-desk-calendar.tsx`, `reservations-page.tsx` (now `BookingsList`), `routes/app/front-desk.tsx` (`?view=list`), `routes/app/reservations.tsx` (redirect), `desktop-shell.tsx`, `notifications.tsx`, `msym.tsx`, `styles.css`, `docs/sitemap.md`, `docs/design-system.md`, decision log.
- **Why:** Abdul: "ايه الفرق بين الصفحة دي و الصفحة دي انا حاسس ان فيه تكرار" and approved merging them.
- **Decisions:** One page, two views; old URL kept as a redirect so links don't break. Front Office persona now has the single Front Desk page. No protected decision affected (PD-10 followed: view switch uses `ui/tabs`).
- **PR:** #31

## 2026-12-01 · Design-system form fields everywhere on desktop (PD-10) · @abdulsalahuddin94-dev
- **What:** New `src/components/hms/fields.tsx`: `TextField`, `SearchField`, `NumberField` (− / +), `DateField` (popover calendar), `TimeField`, `SelectField` (Radix, with hints and groups), `ChoiceCards` (Radix radio cards) and `CalendarGrid`, all on `src/components/ui` with shared `.ds-*` styles. Replaced every native `<select>`, date, time, number, checkbox and radio input on the desktop: New booking, Check availability, Change booking (grouped room list, upgrade charge cards), Check in (key cards stepper), Check out, Cancel, booking panel "Place in a room", Front Desk filters, Reservations (search, assign room, follow-up time), Guest request and Guest waiting dialogs, audit log search, Live Board filters, Reports wing filter, room drawer attendant, Users (search, role, deactivated switch) and the Riwaq AI box. `ui/select` now uses Material Symbols icons. The date navigator uses the shared `CalendarGrid`.
- **Why:** Abdul: "I need to use the design system don't use different components at the same project … save this lesson so Claude and Lovable use it every time", because after the project the team will build the design system and component library from this code.
- **Decisions:** New **PD-10** (protected): one design-system component per job; missing controls are added to the design system first. Written into `CLAUDE.md`, `AGENTS.md` (Lovable reads it), `docs/protected-decisions.md`, `docs/design-system.md` §7·3 and the decision log. The staff phone app (`mobile-*.tsx`) is next; its native controls are untouched in this PR.
- **PR:** #30

## 2026-11-30 · Front Desk date navigator on the design system · @abdulsalahuddin94-dev
- **What:** Replaced the calendar toolbar's loose arrows, Today button and browser date input (`mm/dd/yyyy`, the browser's own blue picker) with one **date navigator**: a joined earlier · Today · later control and a range button ("22 Sep – 4 Oct 2026 · 13 days"). The range button opens the design-system calendar (shadcn `Calendar` in a `Popover`): the days on screen are shaded, today is ringed, Thu/Fri are marked as weekend-rate nights, weeks start on Sunday, and a side list jumps to Today, Tomorrow, This weekend, In a week or Next month. Arrow titles say how far they move (e.g. "Back 7 days"). Files: `front-desk-calendar.tsx` (`DateNavigator`), `msym.tsx` (`ChevronLeft`, `Today`), `styles.css` (`.dn-*`, removed `.tc-nav`/`.tc-jump`/`.tc-range`), `docs/design-system.md`, `docs/sitemap.md`.
- **Why:** Abdul: "حسن تجربة الـDate navigator و خليها تـFollow الـdesign system". The native date input looked and behaved differently per browser and broke the Marsa Dhahab look.
- **Decisions:** A picked day becomes the second column, so the night before stays visible for departures (same rule as Today). Presentation only; no protected decision affected.
- **PR:** #29

## 2026-11-30 · Front Desk calendar: easier to read and to learn · @abdulsalahuddin94-dev
- **What:** On top of the Lovable visual refresh: the calendar shows as many nights as fit the screen (7 to 14), so it never scrolls sideways on a laptop; the arrows move a week. **Hover card** on every booking (status, guest, dates, nights, guests, room, total, the room's live status for today's arrivals, notes). Today's arrivals show whether their room is **ready** (green check) or **being prepared** (amber clock) on the bar itself. An empty night under the pointer shows **+ Book**, which teaches drag-to-book. Short bars show the guest's initials instead of a cut-off name. **Day headers are clickable**: they open Check availability from that date. **Keyboard:** N new booking, A check availability, T today, ← → earlier/later. Files: `front-desk-calendar.tsx`, `booking-dialogs.tsx` (availability can start from a date), `styles.css`, `docs/design-system.md`.
- **Why:** Abdul: "لو فيه اي تحسين ممكن يتعمل في الـUi/ux للصفحة دي نفذه".
- **Decisions:** Presentation only. The ready marker pairs icon + colour with words in the hover card and the bar's label (never colour alone). No protected decision affected.
- **PR:** #28

## 2026-11-30 · Refined Front Desk calendar visuals · @abdulsalahuddin94-dev
- **What:** Replaced floating summary cards with a divided metrics band; separated date/actions from filters; softened the legend; enlarged room rows and booking text; confirmed stays now use cool blue with a status rail and today has a navy date badge. Preserved sticky headers, room details and all booking interactions.
- **Why:** Abdul requested improved visuals for the dense Front Desk calendar.
- **Decisions:** Presentation only; no protected decisions or operational rules changed.
- **PR:** Not created in Lovable; changes saved on the connected branch.

## 2026-11-30 · Front Desk becomes a booking calendar · @abdulsalahuddin94-dev
- **What:** `/app/front-desk` is now an interactive **booking calendar (tape chart)**, like a real PMS. A today strip on top (arrivals, departures, in house, free tonight by type, occupancy) filters the calendar. Rows are the 100 rooms grouped by wing, each with its live status (AI-inspected Ready, Dirty, Cleaning…); columns are 14 nights with the rooms still free each night; bookings are bars with colour + icon + words (arrives today, in house, departs today, confirmed, not arrived, checked out, no room yet, out of order) and a VIP crown. A **No room yet** lane holds bookings without a room. **Drag across empty nights** to book that room, **drag a booking** to move its dates or room, **drag its end** to extend or shorten; nothing changes until the confirmation screen (now vs after, price difference, clashes, free rooms of the same type). New dialogs (`booking-dialogs.tsx`): **Check availability** for a caller (dates + guests → rooms left per type, total price, nearest free dates when sold out, book in one step or show the dates on the calendar), **New booking** (dates, room-type cards with price, room, guest, source, arrival time, guarantee, notes, VIP; **Book and check in now** for a walk-in when the room is ready), **Change booking** (dates, nights, room, upgrade charged or complimentary, reason, send the updated confirmation), **Check in** (ID/passport, payment, key cards; offers ready rooms or "guest is here, clean it first" when the room isn't ready), **Check out** (folio: nights by rate + minibar, paid by; early check-out charges only nights stayed), **Cancel**, and a **booking panel** (dates, room and its live status, rate lines, returning-guest likes, actions, history). Moving an in-house guest needs a Ready room and sends the old room to a departure clean. Guests waiting, requests to housekeeping, arrivals today and minibar charges now sit under the calendar (`ReceptionPanels`). Reservations uses the same dialogs, its Upcoming tab is the next 7 days, and each booking has a **Calendar** button. Data: every occupied room now has an in-house booking (some leave today), this morning's departures are recorded, and about three weeks of future bookings fill the calendar; rates QAR 950 / 1,400 / 2,600 with Thursday and Friday nights 15% higher; reservations gain `checked_out`, `priceType`, `payment`, `idNumber`, `keys`, `history`. `VERSION` 10 → 11. Files: `front-desk-calendar.tsx` (new), `booking-dialogs.tsx` (new), `desktop-pages.tsx`, `reservations-page.tsx`, `routes/app/front-desk.tsx`, `demo-data.ts`, `hms-store.ts`, `styles.css`, docs (sitemap, information architecture, design system, decision log).
- **Why:** Abdul: "صفحة Front desk اعتقد محتاجة تبقى calendar و يقدر يشتغل منه و عليها" — reception must handle a walk-in booking, a caller asking if dates are free, a date change, an upgrade, and a longer or shorter stay, with nothing missing.
- **Decisions:** Logged in `docs/decision-log.md` (supersedes the 2026-11-18 "Reception is minimal" row; rates and availability rules are assumptions). No protected decision is weakened: check-in still needs a Ready room (PD-09), everything stays in localStorage (PD-06), states always show colour + icon + words.
- **PR:** #27

## 2026-11-29 · 3D Map view on the Live Board · @abdulsalahuddin94-dev
- **What:** "Rooms by wing" on the Live Board now has a **Wings / 3D Map** switch next to Filters. Wings (the tiles) stays the default. **3D Map** shows the resort model built in Blender (`public/models/resort_map.glb`, sunset sky `public/textures/qwantani_sunset_puresky_2k.hdr`, Poly Haven CC0) with the same live room data: a label over each wing lists work left (to clean, cleaning, AI check, blocked) with icon + count + words; clicking a wing flies the camera to it, fades the rest of the resort and labels every room (status icon + number, words on hover, status key with counts); clicking a room opens the usual room drawer and the room stays lit while it is open. Filters dim rooms that don't match. Each attendant's wristband shows as a marker on the map (initials + cleaning / paused / on the way), and an SOS marker pulses red, using the smart-resort event engine from PR #25. Drag to turn, scroll to zoom, Esc or "All wings" to go back. The chosen view is remembered in the browser. New: `src/lib/resort-map/engine.ts` (three.js, ported from the Blender viewer prototype; loaded only when the map opens), `resort-map-view.tsx`; touched `desktop-pages.tsx`, `desktop-shell.tsx` (context exposes the open room), `msym.tsx`, `styles.css`, `package.json` (`three` 0.170). Docs: sitemap, information architecture, design system §7·2, decision log.
- **Why:** Abdul: "ممكن نعمل 2 view للغرف، الـView الـDefault اللي عندنا بالفعل و View تاني علامة 3D Map ... مع نفس المعلومات اللي بتظهر في الداشبورد".
- **Decisions:** Logged in `docs/decision-log.md`. Status stays on HTML labels, not roof colours (Abdul dropped roof colours as cartoonish). The water ripple texture is generated in code, so the map needs nothing from a CDN. No protected decision is affected.
- **PR:** #26

## 2026-11-29 · Smart resort on the dashboard · @abdulsalahuddin94-dev
- **What:** One event engine (`src/lib/smart-engine.ts`) now drives the dashboard live, on the demo clock: presence sensors, minibar trays, shared wristbands (tap in / tap out, which also runs the AI photo inspection), guest requests from the in-room QR page, and the assignment autopilot. On screen (`smart-panels.tsx`): **presence** on occupied room tiles ("In" / "Out 42m") and in the drawer; **wristband live line** in Team Progress ("Room 214 · cleaning 18 min", band number); **SOS banner** on every page and at the top of the bell with Call / Send security / Resolved (presenter drill: Alt+Shift+S); **minibar** in the room drawer (taken today, QAR, restock) and a **Minibar charges** panel for Front Office (Post / Post all; unposted charges go on the bill at check-out); **predicted ready time** ("Ready by 13:40 · 92%") from each attendant's real list and pace, with **Fix** on at-risk arrivals in the manager's bell; **Autopilot** panel on Assignments (on / pause, Rebalance now, feed of moves with Undo; hand moves are pinned); **Guest likes** (saved preferences of returning guests) in the drawer and Arrivals today panel; **Room QR** tag on guest-sent requests and a new "Clean my room now" request type; long-DND **welfare checks** now reach Front Office too; **Ask Riwaq AI** assistant panel for the manager (arrivals at risk, who is behind, where is X, minibar, requests, VIPs, SOS, summary, with action buttons); **morning briefing** card on the Live Board. Seed requests now go to the room's attendant (they pointed at removed supervisors). `VERSION` 9 → 10. Files: `smart-engine.ts` (new), `smart-panels.tsx` (new), `demo-data.ts`, `hms-store.ts` (`finishRoom`, `mutate`, pinning), `readiness.ts`, `desktop-pages.tsx`, `desktop-shell.tsx`, `room-components.tsx`, `room-drawer.tsx`, `notifications.tsx`, `msym.tsx`, `styles.css`, docs.
- **Why:** Abdul approved the smart-resort ideas and asked to build them all ("حلو نفذ كله"), without the smart cart and without lost & found ("كنسل حوار المفقودات ده خالص").
- **Decisions:** Logged in `docs/decision-log.md`: shared unnamed wristbands paired per shift; AI assigns daily and the manager edits; guest side is an in-room QR page; no "simulated" tag on the new feeds (the Live Board clock already says simulated, PD-06 holds). No protected decision is weakened. The 3D Map view is a separate thread; the staff-app side is in Eman's repo.
- **PR:** #25

## 2026-11-29 · Dashboard roles cut to Manager and Front Office · @abdulsalahuddin94-dev
- **What:** The account switcher now offers only **Hessa Al Suwaidi · Operations Manager** and **Faisal Al Shehri · Front Office**. The `ADMIN` role, the Admin persona and the seeded admin (Khalid Al Otaibi) are removed; Users page roles are Room Attendant, Front Office and Operations Manager. The Manager already had every page, so Users stays with the Manager and nothing was lost. `FRONT_DESK` is labelled "Front Office" on the Users page too. `VERSION` 8 → 9. Files: `demo-data.ts`, `hms-store.ts`, `desktop-shell.tsx`, `room-drawer.tsx`, `users-page.tsx`, `illustrations.tsx`, `mobile-i18n.ts`, `docs/sitemap.md`, `docs/information-architecture.md`, `docs/decision-log.md`.
- **Why:** Abdul: "خلينا نقتصر الأدوار على الداشبورد لدورين ... خليها بس front office و Manager".
- **Decisions:** Logged in `docs/decision-log.md`. No protected decision is affected.
- **PR:** #24

## 2026-11-29 · AI photo inspection replaces the supervisor · @abdulsalahuddin94-dev
- **What:** There is no supervisor any more. When a room is marked clean, the AI photo inspection (Riwaq Vision) scores every point and releases it straight to Inspected / Ready (`hms.markClean` now records an AI inspection, `by: "ai"`, score 95–99, 21/21 points, `photoBy`). Room drawer shows **AI photo inspection** (score, points passed, who took the photo) and an **AI inspections** tab. Team Progress swaps the Supervisors panel for an **AI photo inspection** panel (rooms inspected, avg score, latest inspections) and shows each attendant's AI score. Reports: **AI inspection pass rate** tile and trend, new **AI inspection score by attendant** chart, new **AI Inspections** export (replaces Inspection Failures). Front Desk guest requests now go to the room's attendant (`requestRecipient`). Supervisor role, seeded supervisors, `/m/inspections`, `/m/inspections/:roomId`, `/m/floor`, the supervisor sign-in job and wing picker on Users are removed. Seed: cleaned rooms are AI-inspected, the failed re-clean samples are gone, the queued guest waits on a room being cleaned. `VERSION` 7 → 8. Files: `demo-data.ts`, `hms-store.ts`, `room-drawer.tsx`, `desktop-pages.tsx`, `desktop-dialogs.tsx`, `reports-page.tsx`, `users-page.tsx`, `notifications.tsx`, `illustrations.tsx`, `mobile-*.tsx`, `mobile-i18n.ts`, `styles.css` (`.supervisor-*` → `.ai-*`), docs.
- **Why:** Abdul: "شيل المشرف خالص و هنتعامل مع الـHappy Scenario، عايزين نبين إن السيستم قوي ومتطور جدًا". He rejected a hybrid AI + supervisor review.
- **Decisions:** Logged in `docs/decision-log.md` (supersedes the 2026-11-18 supervisor-confirmed state and floor-supervisor request rows). No protected decision is weakened: PD-09's Ready rule still needs "inspected", now from the AI. Happy path only, the AI always passes. The matching staff-app change (camera with framing guides, scan animation, boxes on the photo, score) is in Eman's repo EmG38/hotel-hearth-ops, branch `ai-photo-inspection`.
- **PR:** #23

## 2026-11-18 · Larger left-aligned sign-in logo · @abdulsalahuddin94-dev
- **What:** Enlarged the desktop sign-in logo from 128px to 190px wide.
- **Why:** Abdul asked for a bigger logo above the greeting.
- **Decisions:** Kept left alignment and the 24px heading gap; other logo placements and sign-in behavior unchanged.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Settings removed, mobile switch hidden, human staff portraits · @abdulsalahuddin94-dev
- **What:** Removed Settings from the sidebar. `/app/settings` now redirects to the Live Board, and `SettingsPage` and `PropertySettings` are deleted. Each Live Board wing heading shows its room count ("Marina Wing 20 rooms"). Admin now sees Users, Live Board and Reports. The floating desktop/mobile switch (orange phone button, Ctrl+M) is gone from every page, and so is the "Open the staff app" link on the dashboard sign-in. Staff without an uploaded photo now show a human portrait from randomuser.me, picked the same way as Eman's app (first name → men/women set, id hash → number). If the image can't load, they fall back to the illustrated avatar. The account menu uses the same avatar. Files: `desktop-shell.tsx`, `desktop-pages.tsx`, `desktop-dialogs.tsx`, `routes/app/settings.tsx`, `room-components.tsx`, `demo-chrome.tsx`, `mobile-pages.tsx`, `illustrations.tsx` (`portraitFor`, `StaffAvatar`), `styles.css`.
- **Why:** Abdul agreed that a read-only property page isn't settings, and said "شيلها". Room credits and standard times are details for the supervisor. He then asked to hide the mobile button everywhere, because staff use Eman's mobile app, and to use human avatars like hers.
- **Decisions:** Logged in `docs/decision-log.md`. This supersedes the 2026-11-18 "Settings = property only" row and the "no stranger portraits" choice from PR #20. The `/m` routes stay reachable by URL, and narrow screens opening `/login` still go to the staff sign-in. Uploaded photos always win over the sample portrait.
- **PR:** #22

## 2026-11-18 · Left-align sign-in logo above greeting · @abdulsalahuddin94-dev
- **What:** Aligned the compact sign-in logo with the left edge of the greeting and fields.
- **Why:** Abdul clarified that the logo should be left-aligned above "Nice to see you", not right-aligned.
- **Decisions:** Presentation only; dimensions, spacing, mobile sign-in and sign-in behavior unchanged.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Balanced sign-in logo alignment · @abdulsalahuddin94-dev
- **What:** Reduced the sign-in logo to a stable 128px width, removed obsolete card/shadow overrides, and normalized the heading margin with a 24px logo-to-heading gap.
- **Why:** The oversized right-aligned logo looked disconnected from the form in Abdul's screenshot.
- **Decisions:** Presentation only; keep the requested top-right position above the heading and preserve sign-in behavior.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Sign-in logo moved above the heading, on the right · @abdulsalahuddin94-dev
- **What:** On the desktop sign-in screen (`/login`) the hotel logo left the photo panel and now sits above the "Nice to see you" heading, at the right edge of the sign-in panel. `mobile-pages.tsx` moves `.login-logo-card` from `.login-visual-copy` into the form as its first child (the empty `.login-visual-copy` was dropped), and `styles.css` keeps `justify-self:end` with the width clamp down to `150–190px` (150px under 900px). Files: `mobile-pages.tsx`, `styles.css`.
- **Why:** Abdul first asked for the logo on the right, then clarified he meant the top of the sign-in side — above "Nice to see you" — not on the photograph.
- **Decisions:** Presentation only — the logo file, its navy drop shadow, the heading, the inputs and the sign-in action are untouched. Verified at 1903×950 and 700×900: the logo clears the heading, lines up with the right edge of the inputs and the Sign in button, and nothing clips or overlaps in the stacked narrow layout.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Sidebar rosette turns as one ornament · @abdulsalahuddin94-dev
- **What:** The sidebar rosette now has a single rotation. `mandala.tsx` puts every ring, petal, dot and star in one `<g class="mandala-spin">` that turns clockwise once every 240 s; the brass girih core stayed inside it as a colour-only group (`.mandala-core`) with no animation. `styles.css` drops `.mandala-outer` / `.mandala-inner` and the counter-clockwise keyframes, and the `prefers-reduced-motion` stop now targets `.mandala-spin`. Files: `mandala.tsx`, `styles.css`.
- **Why:** Abdul saw two mandalas turning in the sidebar and asked for one. Two layers spinning in opposite directions read as two independent patterns.
- **Decisions:** Geometry, size (760px, `opacity:.19`; collapsed 150px medallion at `.3`), placement behind the nav and the `aria-hidden` / `pointer-events:none` presentation-only rules are unchanged. Verified at 1280×1800: exactly one element inside the SVG carries an animation, open and collapsed, and the rosette reads as a single construction.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Oriental rosette behind the sidebar nav · @abdulsalahuddin94-dev
- **What:** The desktop sidebar has a faint oriental rosette painted behind the navigation: `src/components/hms/mandala.tsx` draws it as inline SVG geometry (a 12-fold petal-and-dot outer ornament over an 8-fold girih star), and `styles.css` sizes it 760px so only its centre shows inside the rail, at `opacity:.19` in sidebar navy with a brass inner star. The outer ornament turns clockwise once every 240 s, the inner star counter-clockwise every 168 s, and both stop under `prefers-reduced-motion`. Collapsed, the rail carries a 150px medallion at `.3` with `stroke-width:2.7`. Files: `mandala.tsx` (new), `desktop-shell.tsx`, `styles.css`.
- **Why:** Abdul asked for an oriental mandala at low opacity rotating very slowly in the sidebar, then for it bigger and more visible with only its centre showing in the rail.
- **Decisions:** Decoration only — `aria-hidden`, `pointer-events:none`, never carries status or text. It sits *behind* the nav, so its rule is written as `.desktop-shell .desktop-sidebar>.sidebar-mandala` to beat the existing `> * {z-index:1}` lift, and the sidebar gets `overflow:hidden; isolation:isolate` to crop it (the account menu is portaled, so it still opens past the edge). The `{12/5}` girih star was moved to the outer ring so its long diagonals do not fall behind the labels, and the collapsed medallion's strokes are thickened because scaling the SVG scales its strokes. Verified at 1590×950 and 1280×1800, open and collapsed: nav labels, hotel name and account row stay readable.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Settings shows the property only · @abdulsalahuddin94-dev
- **What:** `/app/settings` is now a single Property panel: the 5 wings with room counts, and the room types with credits and standard times. The Checklists editor and the Inspection & SLA rules dialog are removed, along with `SettingsDialog`, `ChecklistSettings` and `RulesSettings` in `desktop-dialogs.tsx`. Values stay in the store at their current defaults (pass 90%, inspection required, queue SLA 15 min, DND welfare 24 h, 16 credits).
- **Why:** Abdul asked whether these details are needed now. Eman's staff app has its checklists and inspection points built in, with no editor, so editing them on the dashboard would change nothing on her app.
- **Decisions:** Logged in `docs/decision-log.md`. Bring the editors back when the staff app reads checklists and rules from shared data.
- **PR:** #21

## 2026-11-18 · Staff photos on Create / Edit user · @abdulsalahuddin94-dev
- **What:** The Users dialog has a **Photo** block (upload, or take one on a phone/tablet camera; change or remove). The picture is cropped square and shrunk to 160px before it is saved. It shows in the Users table, on the staff app's "Tap your photo" sign-in, the staff Me page and the dashboard account menu. People without a photo keep the illustrated avatar. Files: `users-page.tsx`, `illustrations.tsx` (`StaffAvatar` renders `staff.photo` when set), `desktop-shell.tsx`, `demo-data.ts` (`Staff.photo`), `hms-store.ts`, `styles.css`.
- **Why:** Abdul: add an avatar photo like Eman's mobile app, whose sign-in is face → PIN.
- **Decisions:** Photo is optional. Placeholder portraits of real strangers (Eman's app uses randomuser.me) are not used; seeded staff keep illustrated avatars.
- **PR:** #20

## 2026-11-18 · Reservations timeline (@abdulsalahuddin94-dev)
- Reservations page: filter tabs became a 4-card summary strip; bookings grouped under hourly timeline markers. Presentation only.


## 2026-11-18 · Simpler dashboard that completes the cycle with Eman's staff app · @abdulsalahuddin94-dev
- **What:**
  - **Notification bell** replaces the Live Board's "Needs you now" strip and the Escalation Center (`notifications.tsx`, was `now-strip.tsx`). It sits top right on every page (on the welcome photo on the Live Board) and holds queue SLAs, DND welfare, guests waiting, arrivals at risk, booking follow-ups and request updates, each with its action. `/app/escalations` now redirects to the board; accountability signals moved to Team Progress.
  - **Users page** `/app/users` (`users-page.tsx`): create, edit, deactivate/reactivate; job, shift, wings for supervisors, phone or work email. Staff-app jobs get a one-time 4-digit PIN (reset any time), dashboard jobs a one-time temporary password. New people appear on the staff sign-in, which now checks their PIN; deactivated people disappear from sign-in and assignment, and their not-started rooms go back to Unassigned. Users moved out of Settings.
  - **Front Desk is minimal:** room status tabs, guests waiting, and **requests to housekeeping** (towels, amenities, extra housekeeping, late checkout, other) sent to the wing's floor supervisor, with Sent → On the way → Done. The supervisor answers from phone alerts (On my way / Done). Arrivals timeline removed from this page. Front Desk persona sees only Front Desk + Reservations, and a slim room drawer (readiness, supervisor check, occupancy, arrival, open requests, Check in/out, Send request).
  - **Reservations page** `/app/reservations` (`reservations-page.tsx`): new reservation (name, phone, email, date, time, nights, guests, room type, VIP, source, notes), assign a room on the day (shows on the board as an arrival), check in, and a **Follow up** tab for guests not arrived 30 min after their time or whose day passed; log the call (still coming + new time, no answer, cancelled, no-show). Sidebar count and bell reminder.
  - **Maintenance removed from the dashboard:** Work Orders page (`/app/work-orders` redirects), work-order dialogs, P1 alerts and the P1 setting; Engineer role hidden on Users and the staff sign-in. Room OOO/OOS blocks stay (they exist in Eman's app).
  - **Same wings and room types as Eman's app:** Marina, Lagoon, Palm, Dune, Oasis Wing; Standard (01–12), Deluxe (13–17), Suite (18–20). Room numbers 101–520 unchanged.
  - Live Board: dropped the duplicate Auto-assign button (it's on Assignments) and the checklist wording.
  - Store: `VERSION` 7 (new `requests`, `reservations`, staff `shift/phone/email/pin/active`); old saves reset to the new seed.
- **Why:** Abdul: remove "Needs you now" and show it through a notification icon; simplify the dashboard so it complements Eman's mobile app; user creation must be on the dashboard; reception only needs room state and to send requests to the supervisor; add reservations with follow-up; remove anything maintenance-related because Eman's app has none; use Eman's wing and room names.
- **Decisions:** Five rows in `docs/decision-log.md` (2026-11-18). The 30-minute follow-up grace is an assumption. No protected decision changed (PD-01 PIN sign-in is kept and now enforced for new users). Docs: `sitemap.md`, `information-architecture.md`, `design-system.md` §7·1.
- **PR:** #19

## 2026-11-18 · English-only sidebar hotel name · @abdulsalahuddin94-dev
- **What:** Removed the typed Arabic hotel name from the shared desktop sidebar, retaining the emblem, English name and RIWAQ credit.
- **Why:** Abdul requested removing «مرسى ذهب» from the sidebar.
- **Decisions:** None; hotel-first branding (PD-05), sign-in logo, mobile and property data remain unchanged.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Sign-in logo: English name and HOTEL in white · @abdulsalahuddin94-dev
- **What:** In `src/assets/marsa-dhahab-logo-on-dark.png`, "MARSA DHAHAB" and "HOTEL" are now white; «مرسى ذهب» stays `#E48B20`, and the thin rules beside HOTEL stay orange.
- **Why:** Abdul: the English text wasn't visible on the photo.
- **Decisions:** None.
- **PR:** #18

## 2026-11-18 · Sign-in logo without card, orange wordmark · @abdulsalahuddin94-dev
- **What:** `/login` logo sits directly on the photo (white card removed) using a new variant `src/assets/marsa-dhahab-logo-on-dark.png` whose wordmark («مرسى ذهب», MARSA DHAHAB, HOTEL) is `#E48B20`; the emblem keeps its colours. Soft navy drop shadow for legibility. The "Heritage Hotel · فندق تراثي" line is removed. The unused navy-wordmark file was dropped.
- **Why:** Abdul's comment on the sign-in screenshot: remove the white background, make the text #E48B20 so it shows, remove the tagline.
- **Decisions:** None.
- **PR:** #17

## 2026-11-18 · Full Marsa Dhahab logo on the desktop sign-in · @abdulsalahuddin94-dev
- **What:** `/login` now shows Eman's full logo (`src/assets/marsa-dhahab-logo.png`: emblem, «مرسى ذهب», MARSA DHAHAB, HOTEL) on a white card over the photo, in place of the typed hotel lockup. The small emblem above "Nice to see you" is removed so the brand shows once. Files: `mobile-pages.tsx` (`DesktopLoginPage`), `styles.css` (`.login-logo-card`).
- **Why:** Abdul asked to use the Marsa Dhahab logo on the dashboard sign-in screen.
- **Decisions:** The logo's navy wordmark is unreadable on the dark navy panel or the photo, so it sits on a light card. Keeps PD-05 (hotel brand first).
- **PR:** #16

## 2026-11-18 · Coastal blue welcome readiness gauge · @abdulsalahuddin94-dev
- **What:** Replaced the welcome gauge's sand/green gradient with existing soft-sky/sky tokens and made its check icon soft sky blue.
- **Why:** Abdul requested blue instead of green on the selected gauge.
- **Decisions:** None; readiness calculations, room status colors, layout and mobile styling are unchanged.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Headerless dashboard and sidebar account switching · @abdulsalahuddin94-dev
- **What:** Removed the shared desktop topbar, its room search and Live clock. Account switching replaces the property card at the bottom of the sidebar, opens upward, and remains available as an avatar when collapsed. Live Board date and simulated Live clock sit below the user's banner name; other pages retain an unframed page heading. Narrow-screen navigation retains a floating menu button.
- **Why:** Abdul requested no header and account switching at the lower left. Existing account choices, navigation restrictions and demo data are unchanged.
- **Checks:** Coastal sweep read photo surfaces across desktop and staff routes, then opened all eight desktop pages and a room drawer: shared navy/sky gradient and cool-white drawer fade, no broken images or runtime errors. Staff palette remains separate by the existing design decision.
- **Decisions:** Keep account switching in the shared sidebar footer so it is reachable across desktop pages without a topbar.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Remove legacy tints from coastal photography · @abdulsalahuddin94-dev
- **What:** Desktop sign-in and Live Board photo overlays now use Marsa Dhahab navy and sky-blue tokens. Sign-in uses the same vertical gradient as the sidebar; removed old purple/brown veils and the brown corner glow. Photographs, layout, mobile palette and sign-in behavior are unchanged.
- **Why:** The regenerated photographs were still tinted by old CSS overlays; this was not established to be a browser-cache problem.
- **Decisions:** Share the coastal gradient and photo-overlay tokens in the desktop theme so image edits cannot be masked by legacy hues.
- **PR:** Not created; direct Lovable edit.

## 2026-11-18 · Hero's dark zone recoloured to the sidebar navy gradient · @abdulsalahuddin94-dev
- **What:** `src/assets/photos/majlis-luxury.jpg` (Live Board welcome hero) edited in place — the dark left third now uses the sidebar's exact navy `#012947` → Gulf blue `#1C82AB` gradient instead of a generic dark overlay, so the banner reads as a continuous extension of the sidebar. Same file name, format and 1920×768 size; no code, layout or colour changes. The rest of the scene (coastal majlis, turquoise water, dhow, orange lantern accents) is untouched.
- **Why:** Abdul: "ممكن الجزئ الغامق اللي على شمال الصورة يبقى بنفس درجات الأزرق اللي في الـSidebar".
- **Decisions:** None new.
- **PR:** —

## 2026-11-18 · Real Marsa Dhahab emblem replaces the interim mark · @abdulsalahuddin94-dev
- **What:** `HotelMark` now renders @EmG38's emblem (`src/assets/marsa-dhahab-emblem.png`, transparent 400×275, sent by Abdul) instead of the interim dhow drawing, on the desktop sidebar, desktop sign-in and the staff app badge. Wide emblem is contained, never stretched (`.hotel-mark-img`).
- **Why:** Abdul: "مش نفس اللوجو"; the first version used a placeholder because the file lived only on Eman's Lovable CDN.
- **Decisions:** None new (PD-05 text updated to name the file).
- **PR:** #15

## 2026-11-18 · Dashboard adopts Eman's Marsa Dhahab design system; drawer shows the supervisor's check, not the checklist · @abdulsalahuddin94-dev
- **What:** Desktop (`/app/*`, `/login`, room drawer) now uses @EmG38's design system from `EmG38/hotel-hearth-ops` (its README tokens and `styles.css`; that repo has no Design.md): orange `#E99023` primary, navy `#012947`, sky `#1C82AB`, cool slate surfaces, status Dirty red / Cleaning amber / Inspect blue / Ready teal, Inter, pill buttons, 16–20px cards. One scoped layer at the end of `src/styles.css` remaps the colour scales. Icons are Google Material Symbols Rounded via new `src/components/hms/msym.tsx` (same export names as lucide, so desktop files changed only their import). Sidebar copies Eman's look: navy → blue gradient, centred hotel mark, card links with icon tiles. The hotel is renamed **Marsa Dhahab «مرسى ذهب»** everywhere (`property`, `HotelMark`/`HotelBadge`, tab titles) with an interim original dhow mark. The room drawer drops the attendant checklist (tab and fact row) and shows a **Supervisor check** box: passed/failed, score, who confirmed and when, from the phone or remote; tabs are now Supervisor checks + Timeline.
- **Why:** Abdul asked to apply Eman's colours, styles, icons, logo and sidebar to his dashboard, and said reception doesn't need the checklist, only the room state the supervisor confirmed from their phone.
- **Decisions:** **Supersedes PD-05** (Dar Al Majlis → Marsa Dhahab), confirmed by Abdul on 2026-11-18 after the explanation. Navy text on orange buttons (white fails WCAG contrast). Staff app keeps its palette and lucide icons for now (mobile comparison is separate work); it does pick up the new hotel name and mark. Eman's emblem PNG lives on her Lovable CDN, so it is not in the repo yet; the dhow mark is a placeholder. Logged in `docs/decision-log.md`; docs: `design-system.md` §0, `DESIGN.md`, `protected-decisions.md`, `sitemap.md`.
- **PR:** #14

## 2026-11-12 · Unified photo-led staff app across roles · @abdulsalahuddin94-dev
- **What:** Supervisor and maintenance task lists now share housekeeping-style photography and summaries; wing tiles and detail screens gain matching photo surfaces. Unified filters, inspection controls, forms, sheets, profile surfaces and sign-in typography.
- **Why:** Requested a more modern and consistent mobile app, with supervisor and maintenance matching housekeeping.
- **Decisions:** Shared mobile photo/content primitives reuse existing refined imagery. No changes to role permissions, sign-in steps, readiness, inspection scoring or maintenance transitions; all protected decisions preserved.
- **PR:** Not created; direct Lovable edit. No Git merge performed.

## 2026-11-12 · Compact mobile scroll chrome and room cards · @abdulsalahuddin94-dev
- **What:** Standard mobile headers shrink on scroll, navigation hides while scrolling and slides back after idle, and room cards reduce from 260px to 224px minimum height.
- **Why:** Requested more space for rooms and less fixed chrome during scrolling.
- **Decisions:** Keep immersive room headers and fixed photography unchanged; preserve title, role, navigation labels and all operational data. Hidden dock is inert and motion respects reduced-motion preferences.
- **PR:** Not created; direct Lovable edit. No Git merge performed.

## 2026-11-12 · Repair staff language switch geometry · @abdulsalahuddin94-dev
- **What:** Fixed the stretched EN / ع selection in Me; both options use shared buttons with equal 44px targets and centered labels, with a direction-aware settings row.
- **Why:** Settings-list button rules were overriding the switch height and borders.
- **Decisions:** Presentation-only fix; preserve PD-02 and existing language preference behavior.
- **PR:** Not created; direct Lovable edit. No Git merge performed.

## 2026-11-12 · Photo-led mobile refresh and visible room back navigation · @abdulsalahuddin94-dev
- **What:** Refined generated suite photograph replaces illustrated shift-progress artwork; mobile room cards use full-card photos and compact overlay details. PIN has masked slots, a compact identity row and 64px keys. Navigation is a light floating dock with persistent labels. Room imagery stays fixed behind scrolling content; a visible back button and start-aligned collapsed title remain at the top.
- **Why:** Requested a more polished mobile experience, larger room imagery, clearer back navigation and improved PIN entry.
- **Decisions:** Preserve all protected decisions and operational logic. Refined mobile photos are opt-in; desktop wing imagery is unchanged.
- **Checks:** Browser sign-in for housekeeper, supervisor and engineer; PIN delete; room back navigation; fixed image during scroll; collapsed title; phone-width layout; entry-flow tests. No runtime errors observed.
- **PR:** Not created; direct Lovable edit. No Git merge performed.

## 2026-11-12 · Explain and confirm before undoing a reasoned decision · @abdulsalahuddin94-dev
- **What:** New `docs/protected-decisions.md`: nine reasoned decisions (`PD-01`…`PD-09`: mobile job → photo → PIN sign-in, one language per screen with English default, shared Android phones and no tablet, picture-first staff app, hotel brand first with "Powered by RIWAQ SYSTEMS", no backend, Thmanyah licence and fallback, heritage "report, don't treat", separate status dimensions), each with what, why, best-practice basis, what breaks if changed, and where in the code. A rule at its top (also in `CLAUDE.md`, `AGENTS.md`, `docs/workflow.md` and the PR template) tells every Claude to stop before changing one, explain it in the person's language, ask "are you sure?", and edit only after a clear yes, then log `Supersedes PD-xx`. Decision log: moved four 2026-11-12 rows that sat outside the table back into it, removed blank lines that split the table, updated the outdated Arabic gap note.
- **Why:** Owner wants @EmG38 or any teammate to understand why something was built a certain way (for example the mobile sign-in) before changing it, so good choices aren't undone by mistake.
- **Decisions:** Applies to everyone, owner included. Owner sign-off entries (brand, no backend) need Abdul's OK when someone else asks; licence/safety entries (Thmanyah files, heritage care) can't be overridden. Logged in `docs/decision-log.md`.
- **PR:** #13

## 2026-11-12 · Dar Al Majlis is the front brand (desktop) · @abdulsalahuddin94-dev
- **What:** Desktop `/login` left side now shows the hotel lockup (Arabic «دار المجلس» over "DAR AL MAJLIS", tight and start-aligned, "Heritage Hotel · فندق تراثي"); footer reads "© 2026 Dar Al Majlis Hotel · Powered by RIWAQ Systems". Sidebar brand and the sign-in form use the shared Dar Al Majlis seal (`HotelMark` from `hotel-mark.tsx`, same as mobile) with the hotel name and "Powered by RIWAQ Systems"; the footer uses `PoweredByRiwaq`. Desktop tab titles end with "· Dar Al Majlis"; chart exports credit the hotel. Files: `mobile-pages.tsx` (DesktopLoginPage only), `desktop-shell.tsx`, `reports-page.tsx`, `src/routes/app/*`, `login.tsx`, `index.tsx`, `__root.tsx`, `styles.css`.
- **Why:** Owner: the Arabic and English sat far apart, and hotel staff shouldn't see RIWAQ more than their own hotel. A Dar Al Majlis website is planned.
- **Decisions:** Riwaq = vendor credit only. Mobile screens are left to the mobile redesign work to avoid conflicts. Logged in `docs/decision-log.md`.
- **PR:** #11

## 2026-11-12 · Premium staff app: one language, hotel mark, tab dock, immersive room, Android frame · @abdulsalahuddin94-dev
- **What:** Staff app (`/m/*`) shows one language at a time: English by default, full Arabic RTL behind an EN / ع switch (sign-in hero, Me → Language, presenter panel). New `src/lib/mobile-i18n.ts` holds the strings and Arabic mappings for seeded data; shared chips, badges, heritage notice and room cards follow the staff-app language while desktop stays English. The hotel brand leads: new Dar Al Majlis logo (`hotel-mark.tsx`, mark + «دار المجلس» / DAR AL MAJLIS lockup) replaces the Riwaq icon on the mobile sign-in, with a small "Powered by RIWAQ SYSTEMS" credit on sign-in and Me. The plain tab bar is now a floating espresso dock with a gliding brass arch under the active tab. Room detail opens with a full-bleed photo from the top edge, room name and data on it; on scroll the photo drifts and fades and the title shrinks into a compact top bar (`room-hero.tsx`). The iPhone mockup is now a generic Android phone (`.device-*` classes, renamed from `.iphone-*`). Sign-in flow unchanged, restyled.
- **Why:** Owner feedback: mixed Arabic/English text, hotel badge reused the product icon, boring tab bar, dull room header; asked for premium work. Owner chose to keep the PIN sign-in after the reasoning (shared devices, fast handover, low-literacy staff) and asked for an Android-style device since hotels hand out phones.
- **Decisions:** English default + Arabic switch; PIN sign-in kept; Android mockup, no tablet; own hotel mark. Logged in `docs/decision-log.md`. Docs: `design-system.md` (§7, §7b), `sitemap.md`.
- **PR:** #10

## 2026-11-12 · Wing-specific room drawer photography · @abdulsalahuddin94-dev
- **What:** Added four distinct generated wing photographs and a faded drawer header with wing identity, room type/task icons and existing VIP/Queue/Alert/Re-clean tags. Existing Courtyard Wing keeps its courtyard photo.
- **Why:** Owner requested a visual wing-level header instead of a long descriptive line.
- **Decisions:** Preserve all wing and room-type assignments; tags reflect existing data only. No operational changes.
- **PR:** Not created; direct Lovable edit.

## 2026-11-12 · Sign-in-first preview flows · @abdulsalahuddin94-dev
- **What:** Home opens desktop sign-in, or mobile shift sign-in on phones. Switching experiences also opens sign-in. Verified desktop submission and all three mobile job → person → PIN flows; two entry-routing tests pass.
- **Why:** Owner asked both dashboard and mobile flows to start at the login screen.
- **Decisions:** Presentation routing only; no real authentication or access protection added. Deep links stay accessible.
- **PR:** Not created; direct Lovable edit.

## 2026-11-12 · Refined hotel welcome photography · @abdulsalahuddin94-dev
- **What:** Replaced the Live Board welcome image with a generated daylight luxury heritage lounge; retained greeting, readiness gauge and all workflows. Completed social metadata on existing detail pages.
- **Why:** Owner said the pictured interior felt primitive rather than hotel-like.
- **Decisions:** Change the referenced welcome photograph only; fictional property, no real hotel, people, text or logos. Existing images remain available. Logged in `docs/decision-log.md`.
- **PR:** Not created; direct Lovable edit.

## 2026-11-12 · Thmanyah from a local, git-ignored folder · @abdulsalahuddin94-dev
- **What:** New `public/fonts/thmanyah/` (git-ignored except its README) and `src/lib/local-fonts.ts`: on a local dev server the app loads Thmanyah `.woff2` files from that folder, so nobody has to install the font in their OS. Setup steps in the folder README, the main README and `CLAUDE.md` (Claude reminds a new teammate on first run). Font stacks in `src/styles.css` gained "Riwaq Arabic Files" / "Riwaq Arabic Display Files".
- **Why:** Owner wants @EmG38 to work with the same font as soon as she clones the repo. The licence forbids putting the files in the repo, so each person downloads them once from font.thmanyah.com.
- **Decisions:** Files never committed; the shared Lovable preview never requests them. Logged in `docs/decision-log.md`.
- **PR:** #9

## 2026-11-12 · Closer Arabic web fallback for Thmanyah · @abdulsalahuddin94-dev
- **What:** Arabic text now falls back to **Almarai** (UI) and **Markazi Text** (brand «رِواق», display) from Google Fonts instead of IBM Plex Sans Arabic. Thmanyah still comes first via `local()` where installed. Files: `src/styles.css`, `src/routes/__root.tsx`, design docs.
- **Why:** Owner asked why the chosen Arabic font doesn't show on Lovable. Thmanyah's licence keeps its files off the web, so anyone without it installed saw Plex; this makes them see something close.
- **Decisions:** Fallback picked by rendering ten free sans and nine free display fonts next to the real Thmanyah files. Font files still not committed. Logged in `docs/decision-log.md`.
- **PR:** #8

## 2026-11-11 · Generated photos for sign-in, board hero and rooms · @abdulsalahuddin94-dev
- **What:** Seven AI-generated photos in `src/assets/photos/` (WebP, 42–139 KB): courtyard at dusk (desktop `/login`), courtyard at dawn (mobile `/m/login`), majlis at night (Live Board welcome hero) and one photo per room type (Heritage, Courtyard, Twin, Suite) used on mobile room cards, inspection cards and the room-detail banner. New `RoomPhoto` component and `photos` map in `illustrations.tsx`. SVG pictograms, avatars and job pictures stay.
- **Why:** Owner asked for more creative generated imagery that expresses the project instead of drawn scenes.
- **Decisions:** Images were generated with Lovable's image generation (owner's pick; Figma was view-only and Gemini MCP lives only on the owner's PC) in a separate scratch Lovable project. Prompts forbid people, text, logos and any real hotel. Logged in `docs/decision-log.md`.
- **PR:** #7

## 2026-11-11 · Pictures everywhere: illustrated sign-in, picture-first mobile, board welcome hero · @abdulsalahuddin94-dev
- **What:** New `src/components/hms/illustrations.tsx` (original SVG: courtyard scene, room interiors per type with bed state, staff portraits, job pictures, empty-state art, tinted pictograms + icon maps). Desktop `/login` is a split screen (courtyard at dusk + night form, remember-me switch, link to the staff app). Mobile `/m/login` is full-screen and picture-first: pick your job → tap your face → PIN. Mobile rooms, room detail (banner), checklist (pictogram per item), issue/pause/skip sheets, jobs, inspections, Me and empty states all carry pictures. Live Board opens with a welcome hero (greeting, dusk courtyard, readiness gauge). `MobileShell` gained a `bare` mode.
- **Why:** Owner said the app had no visuals and looked boring; field staff are low-literacy users, so pictures must carry meaning. Owner shared Vision UI screenshots as the mood (hero cards, glow, split sign-in).
- **Decisions:** Original hand-drawn SVG only (no photos, no real hotel imagery); pictures never replace words or status chips; one readiness gauge allowed in the welcome hero. Logged in `docs/decision-log.md`.
- **PR:** #6

## 2026-11-11 · Shared repo context, docs and changelog · @abdulsalahuddin94-dev
- **What:** Added `CLAUDE.md` (entry point for any Claude session), `CHANGELOG.md`, `docs/README.md` (docs index), `docs/workflow.md` (how two people + Claude work together), `docs/sitemap.md`, `docs/information-architecture.md`, `docs/design-system.md`, `docs/research/` (housekeeping research, v1 user flows and data schema, raw inputs, hotel link directory), and a PR template. Reworked `docs/decision-log.md` with Why/By columns. Updated `AGENTS.md` and `README.md` to point to all of it.
- **Why:** EmG38 and Abdul each open the repo in their own Claude; the repo itself must carry the research, IA, sitemap, design system and the history of who decided what.
- **Decisions:** The repo is the shared brain; every merge updates this changelog; decisions also go in `docs/decision-log.md`.
- **PR:** #5

## 2026-11-11 · Thmanyah: map all weights in local() · @abdulsalahuddin94-dev
- **What:** `src/styles.css` maps every Thmanyah weight in `local()` `@font-face` rules; Arabic sub-labels prefer Thmanyah.
- **Why:** The new Arabic font wasn't showing; only some installed weights were matched.
- **Decisions:** Still local-only, no font files in the repo (licence).
- **PR:** #4

## 2026-11-11 · Dashboard: Needs-you-now, quiet tiles, arrivals timeline · @abdulsalahuddin94-dev
- **What:** Live Board opens with a Needs-you-now strip; room tiles are quiet, only exceptions get a fill; Front Desk and Reports lose their metric-card rows; Front Desk gets an arrivals timeline with estimated ready times; one primary action per escalation.
- **Why:** The board looked busy; the owner picked the "calm ledger" direction.
- **Decisions:** Dashboard direction "calm ledger + arrivals timeline".
- **PR:** #3

## 2026-11-10 · impeccable + Intent design pass · @abdulsalahuddin94-dev
- **What:** Applied impeccable critique/polish and Intent heuristics/WCAG checks across the Riwaq UI; added `PRODUCT.md` and `DESIGN.md`.
- **Why:** Consistent design quality and accessibility; shared design tooling for the team.
- **Decisions:** UI work follows impeccable + Intent.
- **PR:** #2

## 2026-11-10 · Rebrand to Riwaq; Thmanyah font; no demo wording · @abdulsalahuddin94-dev
- **What:** Rebranded TrianglZ HMS to Riwaq (arch mark, juss/brass palette, wings, Gulf staff and guests, heritage assets with "awaiting specialist approval"); cleaned the top bar; Thmanyah Arabic font via `local()`; removed "Demo" pills (presenter controls moved into the account menu); added `docs/specs/` and `docs/decision-log.md`.
- **Why:** New primary spec for a Gulf heritage hotel; owner wants it to read like a real product.
- **Decisions:** No backend; fictional property Dar Al Majlis; Thmanyah local-only (licence); auto-merge to main.
- **PR:** #1

## 2026-09-23 · TrianglZ HMS demo (pre-Riwaq) · @abdulsalahuddin94-dev
- **What:** Built in Lovable plus local edits: app shell, Live Board, mobile role screens, interactive checklist/inspection/work orders, Apple-style refinement, board without horizontal scroll, Reports with PNG/CSV export.
- **Why:** First demo answering the client's Q1–Q3 (who did the work, which items, is the room ready).
- **Decisions:** Ready is derived, never set by hand. See `docs/research/housekeeping-research.md`.
- **PR:** none (direct commits)
