# Design system

Brand ownership (2026-12-01, supersedes PD-05): Marsa Dhahab is the sole visible system brand. No vendor name or Powered by credit on desktop, staff phones, browser metadata or report exports. Shared hotel emblem supplies the browser icon; AI tools are “Ask Ai”, “Ai Vision” and “Ai Autopilot”. Internal font-family and storage identifiers remain unchanged.

Booking side drawer (2026-12-01): a 560px-wide panel constrained to the viewport, with a fixed guest identity header and action footer around an independently scrolling detail area. Stay dates use a two-column range; room, phone and payment use quiet aligned rows. Rate breakdown retains existing calculations and highlights the total on the semantic info surface. Preferences and history are divided sections. Shared Button/SelectField controls use 44px action targets, one full-width primary action and a single full-width “Edit booking” action for dates, stay length, room moves and upgrades; cancellation stays separate. Changes are scoped to `.booking-sheet`/`.booking-detail` and do not affect room drawers or operational rules.

Front Desk reception work below the calendar uses four equal-width, 440px-high cards with 24px corners and fixed 132px headers. Each `.reception-card-body` scrolls independently, supports keyboard focus, and contains wrapping detail rows with actions on a separate line. All four cards remain present with empty states. Below 1250px the grid becomes two columns, and below 600px one column. All actions use the shared Button; changes are scoped to `.fd-below` and preserve operational states.

Rounded pass (2026-12-01): the metrics strip (`.fd-kpis`), the booking calendar (`.tc-wrap`) and each wing group (`.tc-group`) carry 20px corners, the reception cards 24px, room tiles 16px, and booking bars and day pills are full pills (`999px`). Radii come from the shared tokens (`--r-sm` … `--r-2xl`) — the scheduler block that overrides the calendar is the single place to change them.

Desktop photography overlays and sign-in backgrounds use `--md-photo-overlay` and `--md-coastal-gradient`, shared with the sidebar. Do not apply legacy purple/brown night veils over the coastal images. Photo files and mobile styling remain independent.

Desktop workspaces have no topbar: account switching lives at the sidebar bottom, opening upward and reducing to an avatar in the collapsed sidebar. Live Board shows its date and simulated Live clock beneath the banner name. Other pages use an unframed content heading. At narrow widths a floating Menu button keeps navigation accessible.

The Live Board welcome readiness gauge uses `--md-sky-soft` → `--md-sky` for its ring and soft sky blue for its check icon; room-status colors remain unchanged. The donut sits beneath the Ask Ai and notification buttons in the banner's right column; the greeting spans both rows on the left. Narrow desktop layouts stack without overlap.

The desktop sidebar carries a decorative oriental rosette (`mandala.tsx`): inline SVG geometry, a 12-fold petal-and-dot outer ornament over an 8-fold girih star. It is drawn 760px wide so only its centre — the star, rings and petals — shows inside the 256px rail, at `opacity:.19` (navy `--sidebar`, inner star in `--brass-600`). The whole ornament is one group and turns one way — clockwise, once every 240 s — and stops under `prefers-reduced-motion`. The brass core is a colour only: it has no animation of its own, because two layers turning in opposite directions read as two mandalas. The `{12/5}` girih star rides the outer ring on purpose: at this size only its upper and lower points reach the visible band, so no lattice of long diagonals falls behind the nav labels. Collapsed, the rail shows a 150px medallion at `opacity:.3` with `stroke-width:2.7` — shrinking the SVG shrinks its strokes, so they are thickened back to about 1px. It is `aria-hidden`, `pointer-events:none`, cropped by the sidebar's `overflow:hidden`, and must never carry status, meaning or text.

The working reference for anyone (or any Claude) touching the UI. Three files, one system:

| File | Role |
|---|---|
| `src/styles.css` | **Source of truth.** Tokens (`:root`) and every component class. If this doc and the CSS disagree, the CSS wins; fix the doc. |
| `DESIGN.md` | Short summary in the impeccable format (read by the `/impeccable` skill). |
| `docs/design-direction.md` | The mood: Gulf courtyard, reference hotels, what not to copy. |

**When you change a token, a component's look, or add a component: update this file and `DESIGN.md` in the same commit, and add a `CHANGELOG.md` line.**

## 0. Desktop dashboard: Marsa Dhahab design system (2026-11-18)
The desktop app (`/app/*`, `/login`, room drawer) uses @EmG38's design system from `EmG38/hotel-hearth-ops` (its README tokens and `src/styles.css`; that repo has no separate Design.md). It is applied as one scoped layer at the end of `src/styles.css` ("Marsa Dhahab design system") that remaps the primitive scales, so existing component classes follow. Sections 1–7 below still describe the staff app and the component names.

| Token | Value | Use |
|---|---|---|
| primary | `#E99023` orange (`--brass-*` scale remapped) | primary buttons, active nav tile, focus ring. Text on it is navy `#012947` (white is 2.4:1 and fails WCAG). |
| navy | `#012947` (`--neutral-900`) | text, sidebar top, secondary buttons |
| sky | `#1C82AB` / soft `#83AEC8` | sidebar gradient end, third accent |
| surfaces | `#F7F9FB` page · `#FFFFFF` cards · `#EEF3F7` muted · border `#CFDBE6` | |
| text | `#012947` · variant `#45546B` · subtle `#8F9BAB` | |
| status | Dirty `#DC2626` · Cleaning `#D97706` · Inspect `#4389B1` · Ready `#0D9488` · OOO `#1E2A3E` · OOS `#9AA6B4` | always with icon + words |

- **Type:** Inter for UI and headings; Arabic falls back to Riwaq Arabic (Thmanyah, local only) then Almarai.
- **Icons:** Google Material Symbols Rounded (Google Fonts). `src/components/hms/msym.tsx` draws each ligature inside an `<svg>` and keeps the old lucide export names, so desktop files switch by import only. Filled variant for active nav and solid status icons. The staff app still uses lucide.
- **Sidebar:** navy → sky gradient with soft orange/sand glows; centred hotel emblem (`marsa-dhahab-emblem.png`, 84×58, contained) and English hotel name only; each link is a 16px-radius card with a 40px icon tile (orange tile + white-glass card when active).
- **Shape:** cards 16–20px radius, soft navy-tinted shadows, pill buttons (`--btn-radius: 999px`).
- **Sign-in (`/login`):** full logo `marsa-dhahab-logo-on-dark.png` (Arabic name `#E48B20`, MARSA DHAHAB and HOTEL white) above the "Nice to see you" heading, at the **left** edge of the sign-in panel (`justify-self:start`, 190px wide). A 24px gap separates the mark from the heading; no card, drop shadow or tagline. The photo panel carries no logo.
- **Room drawer:** no checklist; a "Supervisor check" box shows the state the supervisor confirmed on their phone (`.supervisor-check`).

## 1. Principles
1. Operate mode: calm, warm, precise. The work leads; ornament is rare.
2. One signature: the riwaq arch (brand mark + heritage marker). Nothing else decorative.
3. Status = colour + icon + words, always.
4. Exceptions get colour; normal stays quiet.
5. Looks like a real product: no "Demo" pills, no fake "connected" claims.

## 2. Colour tokens
Two layers: primitives (OKLCH scales) → semantic tokens (shadcn names). Use semantic tokens in components.

| Primitive | Scale | Meaning |
|---|---|---|
| `--neutral-*` | 50–950 | Juss plaster → sand → deep brown. Page `#f6f1e8`, text `neutral-900`, sidebar `neutral-900/950`. |
| `--brass-*` | 50–950 | The only accent: primary buttons, focus ring (`brass-600`), active nav. |
| `--success-*` | 100/500/800 | Palm green → **Ready** |
| `--info-*` | 100/500/800 | Muted blue → **Awaiting inspection** |
| `--warning-*` | 100/500/800 | Ochre → **Cleaning** |
| `--error-*` | 100/500/800 | Terracotta → **Dirty**, destructive |
| `--dnd-*` | 100/500/800 | Plum → **DND** |
| `--blocked-*` | 100/500/800 | Basalt → **OOO** (hatch) / **OOS** (dots) |

Semantic: `--background`, `--foreground`, `--card`, `--primary` (+ `-hover`, `-press`, `-foreground`), `--secondary`, `--muted`, `--muted-foreground`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--sidebar*`.

Contrast: small text ≥ 4.5:1. Brass on white fails for text, so brass buttons use dark text (`--primary-foreground: neutral-950`).

## 3. Status mapping
Defined once in `statusMeta` (`src/lib/demo-data.ts`) and rendered by `StatusChip` / `StatusDot` (`src/components/hms/status.tsx`). Never hand-roll a status colour.

| Status | Label / Arabic | Icon (lucide) | Class |
|---|---|---|---|
| READY | Ready / جاهزة | CheckCircle2 | `status-ready` |
| AWAITING_INSPECTION | Inspect / بانتظار الفحص | ClipboardCheck | `status-inspect` |
| CLEANING | Cleaning / قيد التنظيف | Sparkles | `status-cleaning` |
| DIRTY | Dirty / غير نظيفة | Bed | `status-dirty` |
| DND | DND / عدم الإزعاج | Moon | `status-dnd` |
| BLOCKED_OOO | Out of order / خارج الخدمة | Wrench | `status-blocked hatch` |
| BLOCKED_OOS | Out of service / خارج الخدمة مؤقتًا | Ban | `status-blocked dotted` |
| OCCUPIED | Occupied / مشغولة | User | `status-occupied` |

## 4. Typography
- UI: `--font-sans` = system / SF Pro / Inter, then **"Riwaq Arabic"** (Thmanyah via `local()`), then **Almarai** (Google Fonts, closest free match).
- Brand: the **hotel** leads (`.hotel-lockup`: Arabic name above the uppercase English name, same start edge); No vendor credit is displayed. `--font-brand` Cormorant Garamond (English hotel name); `--font-brand-ar` Thmanyah Serif Display («مرسى ذهب»), then **Markazi Text** (Google Fonts, closest free match).
- Scale: h1 26px/1.25 · body 15px · label 13px · caption 12px. Tabular numbers for counts and times.
- **Thmanyah only renders on machines that have it**: installed in the OS, or as `.woff2` files in the git-ignored `public/fonts/thmanyah/` (loaded on a local dev server only by `src/lib/local-fonts.ts`); everyone else (e.g. the Lovable link) sees Almarai / Markazi Text. Never commit font files (licence). See `decision-log.md`.

## 5. Shape, depth, spacing: design tokens (PD-11, 2026-12-01)
One set of tokens, defined once at the end of `src/styles.css` (§Design tokens). Never type a raw pixel value for spacing, card radius, card border or card shadow; use the token.

| Token | Value | Use |
|---|---|---|
| `--space-1` | 8px | inside a group: list rows, gaps between small controls, icon ↔ text in a tile |
| `--space-2` | 16px | card padding, gap between cards, between sections inside a card |
| `--space-3` | 32px | page padding (desktop), hero padding |
| `--space-half` | 4px | **exception, tight inline only**: title ↔ subtitle, icon ↔ label inside a chip or badge. Never between cards or sections. |
| `--radius-card` | 24px | every Card on the page background |
| `--radius-inset` | 16px | a Card inside a Card (table, wing group, AI check, filter box, stat tile) |
| `--radius-control` | 12px | inputs, selects, small tags, icon tiles |
| `--radius-pill` | 999px | buttons, chips, status pills |
| `--card-border-width` / `--card-border-color` | 1px / `--border` | the one card border; states change only the colour token (e.g. over-target = `--error-500`) |
| `--card-shadow` | `0 1px 2px rgb(20 35 63/.03), 0 2px 6px rgb(20 35 63/.03)` | the one card shadow, kept very soft (owner-approved level); inset cards have none |
| `--card-padding`, `--card-gap` | `--space-2` | card padding and the gap between cards |

- Legacy names (`--r-sm/md/lg/xl/2xl`, `--lift-1`, `--hairline`) are aliases of the tokens above so old rules land on the same scale. Don't use them in new code.
- Page rhythm: 32px around the page (16px on phones), 16px between cards, 16px inside cards.
- Motion: `--ease` cubic-bezier(.2,.8,.2,1); keep it short and functional.

### 5·1. Card: the one surface component
`src/components/ui/card.tsx` → `.ds-card`. Every card, panel, KPI strip and tile on the desktop is a `Card`; nothing else draws a white rounded box.

| Prop | Values | When |
|---|---|---|
| `variant` | `surface` (default) · `inset` | `inset` for a card inside a card: 16px radius, no shadow |
| `padding` | `md` (16, default) · `none` · `sm` (8) · `lg` (32) | `none` when the card has its own header/body/table sections (they use 16); `sm` for compact stat tiles; `lg` for the hero only |
| `tone` | `default` · `media` · `glass` | `media` for photo or dark surfaces (welcome hero, staff timeline): hides the light border rim. `glass` for a panel floating over a live picture (map wing drawer): `--glass-bg` fill with `--glass-blur`, `--glass-border` rim, `--glass-shadow` |
| `asChild` | boolean | render as the child element (`section`, `article`, `button`, `li`) |

`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` use the same 16px padding. States (selected, over target, AI pass/fail) set `--card-border-color`; they never add a second ring or shadow. Converted on 2026-12-01: welcome hero, morning briefing, readiness ribbon, Rooms by wing, filters, staff timeline, Front Desk KPI band, booking calendar and wing groups, the four reception cards, bookings list and its summary tiles, Team tables, AI inspection tiles, accountability signals, Assignment pool and attendant columns, autopilot, Reports stat row and chart cards, Users table, room drawer AI check, minibar and guest-likes boxes, inspection history.
- Motion: `--ease` cubic-bezier(.2,.8,.2,1); keep it short and functional.

## 6. Buttons
`src/components/ui/button.tsx` adds Riwaq variants: `hmsPrimary` (brass), `hmsSecondary` (dark), `hmsGhost`; sizes `hmsSm`, `hmsMd`, `hmsLg`, `hmsIcon`, `hmsXl` (64px mobile footer action). Targets ≥ 44px, mobile primary 64px, visible focus ring.

## 7. Component inventory
| Component | Code | CSS prefix |
|---|---|---|
| Desktop shell (sidebar, top bar, account menu, skip link) | `desktop-shell.tsx` | `.desktop-*`, `.user-menu-*` |
| Needs-you-now strip | `now-strip.tsx` | `.now-*` |
| Readiness ribbon (filters board) | `desktop-pages.tsx` | `.readiness-ribbon`, `.ribbon-*` |
| Room tile / floor board / room card | `room-components.tsx` | `.room-tile`, `.floor-*` |
| Heritage notice (arch icon, text only) | `room-components.tsx` | `.heritage-notice` |
| Room drawer | `room-drawer.tsx` | `.room-drawer`, `.drawer-*` |
| Arrivals timeline | `arrivals-timeline.tsx` | `.arr-*` |
| Front desk today strip and panels | `front-desk-calendar.tsx`, `desktop-pages.tsx` (`ReceptionPanels`) | `.fd-kpis`, `.fd-occ`, `.fd-below` |
| Booking calendar (tape chart): sticky day header with free count, sticky room column with live status, half-day bars, ghost while dragging, resize handle | `front-desk-calendar.tsx` | `.tc-*` |
| Date navigator: segmented earlier · Today · later control (40px, `--r-sm`, card surface, hairline border) and a range button showing the window and its length; opens the shadcn `Calendar` (react-day-picker) in a `Popover` with quick jumps. Window = accent fill, its first and last day = primary (navy text), today = navy ring + dot, Thu/Fri numbers in `--primary-press` for the weekend rate. Material Symbols chevrons. Use it for any page that moves a date window. | `front-desk-calendar.tsx` `DateNavigator` | `.dn-*` |
| Calendar helpers: hover card (`.tc-card`), empty-night "+ Book" hint (`.tc-hint`), room-ready / being-prepared marker on arrival bars (`.tc-ready`, `.tc-wait`), initials on short bars (`.tc-bar-narrow`), clickable day headers (`button.tc-day`); nights shown = what fits (7–14) | `front-desk-calendar.tsx` | `.tc-*` |
| Booking states (always colour + icon + words): arrives today = orange, in house = navy, departs today = sky, confirmed = sand, not arrived = red outline, checked out = grey, no room yet = white outline, out of order = hatched | `booking-dialogs.tsx` `barMeta` | `.bar-*` |
| Booking dialogs: availability list, room-type cards with price, folio lines, now-vs-after table, conflict box with free alternatives | `booking-dialogs.tsx` | `.avail-*`, `.type-card*`, `.folio-*`, `.change-compare`, `.conflict-*` |
| Reports charts | `reports-page.tsx` (Recharts) | `.chart-*`, `.report-*` |
| Dialogs | `desktop-dialogs.tsx` | `.hms-dialog`, `.dialog-*` |
| Mobile shell, Android device frame, sheet | `mobile-shell.tsx` | `.mobile-*`, `.device-*`, `.m-sheet-*` |
| Tab dock: light floating surface, sliding palm-green active indicator, persistent icon-and-text labels | `mobile-shell.tsx` `TabDock` | `.tab-dock*` |
| Immersive room hero: photograph fixed within the phone; content scrolls over it; persistent back button and start-aligned collapsed room title | `room-hero.tsx` | `.room-fixed-photo`, `.room-hero*`, `.room-topbar*`, `.room-body` |
| Hotel mark «دار المجلس» (khatam star + dallah), separate from the Riwaq product mark | `hotel-mark.tsx` | `.hotel-badge*` |
| Staff-app language switch (EN / ع) | `mobile-pages.tsx` `LangSwitch` | `.lang-switch` |
| Mobile checklist, meter, inspection | `mobile-detail.tsx` | `.m-check*`, `.m-meter*`, `.m-point*` |
| Empty / skeleton / error states (optional `art` picture) | `demo-states.tsx` | `.empty-state-art` |
| Illustration kit: `CourtyardScene`, `RoomArt`, `StaffAvatar`, `RoleArt`, `EmptyArt`, `Picto` + icon maps | `illustrations.tsx` | `.picto`, `.zone-*`, `.cat-*`, `.tone-*` |
| Welcome hero (Live Board: greeting, courtyard at dusk, readiness gauge) | `desktop-pages.tsx` | `.welcome-*` |
| Desktop sign-in (split: courtyard scene + night form) | `mobile-pages.tsx` `DesktopLoginPage` | `.login-*` |
| Mobile sign-in (job picture → face → PIN) | `mobile-pages.tsx` `MobileLoginPage` | `.m-login-*`, `.m-role-card`, `.m-face-grid` |

## 7·1. Added 2026-11-18
- **Notification bell** (`notifications.tsx`, `.notif-bell`): 44px round button, top right of every page heading; glass variant `.notif-bell-photo` on the Live Board welcome photo. Count badge is orange (navy text); red when an item is an error. Opens a 440px popover of `now-item` rows (icon + title + detail + one primary action + Room link). The aria-label states the count, so the badge is never colour alone.
- **Request / booking state pills** (`.request-state` + `.req-pending|ack|done|cancelled`): icon + text + tint, e.g. Sent (clock), On the way (walking), Done (check), Not arrived (phone).
- **Users table** (`.users-row`) and **one-time PIN reveal** (`.pin-reveal`): four large digit tiles, shown once.
- **Reservation rows** (`.res-row`): time column, guest + details, room select + status chip, state pill, actions. Late rows get a soft warning wash plus the "Not arrived" pill.

## 7·2. Live Board Map (3D main view; reworked 2026-12-01)
- **View switch** (`.board-view-switch`, a `.segmented` radiogroup): Wings (grid icon) | Map (`map`), next to Filters.
- **Wing buttons** (`.rm-wingbar`, radiogroup of `.rm-wingbtn`): white pills above the map: "All wings · N to do", then each wing with one tag: "N to do" (list icon, warning tint), "Ready" (check, success tint), SOS (red). The picked one is dark (`.rm-wingbtn-on`).
- **Map stage**: `Card variant="inset" padding="none" tone="media"` (`.resort-map-stage`), full width, screen height minus the header (560–1100px). Inside: poster (`.rm-poster`, the live first frame, near top-down, `object-fit: cover`), canvas, labels layer, glass wing buttons over the top (`.rm-wingbar`), hint pill (bottom-left) and `Button hmsIcon` zoom (bottom-right, moves left of the drawer).
- **Wing drawer** (`Card variant="inset" tone="glass"`, `.rm-drawer`, 340px floating over the right of the map; the picture shifts left by half its width): wing name + description, close `Button hmsIcon`, `StatusChip` counts, every room as a row button (`.rm-row`: number, `StatusChip`, attendant or live line), attendants here. Hover/focus a row → that room glows on the model and gets its label; click → camera to the front of the room → room drawer.
- **Room label** (`.rm-chip`): only for the hovered, flown-to or open room: status icon + number + status word, attendant initials, brass ring when open.
- **Housekeeper tracking**: shared `Button` toggles **Track housekeepers / Exit housekeeper view**. North-up camera locks pan, rotation, zoom and room/wing flights and frames the rooms themselves, not the whole resort rectangle, so the picture sits close enough to read. Small sky navigation arrows (22px) with a soft position halo and a name pill show each person; each arrow keeps its own bearing, and a stationary attendant turns slowly around the room so no arrow freezes. Selecting an arrow or staff row highlights the same person without moving the camera. The shared glass `Card` lists portraits and icon + activity text with independent scrolling, and the tracking camera keeps the rooms inside the free area left of that card, the same inset the wing drawer uses, so a name pill never sits under it. Positions, the slow stroll pace and the idle turn are explicitly **simulated** from existing wristband/queue data. Reduced-motion mode uses stationary markers. On narrow screens the status list becomes a short bottom panel.
- **Camera**: overview from the south at 56°, framed by height (any width shows the whole resort); wing 46°, turned 25°; room: in front of its facade at 56°.
- **Room drawer from the map**: `SheetContent overlay="clear"` (no tint, no blur) so the room stays visible beside the drawer.
- Status roof colours on the 3D buildings are not used (owner: looked cartoonish).
## 7·2. Added 2026-11-29 (smart resort, `smart-panels.tsx`)
- **SOS banner** (`.sos-banner`): 2px terracotta border, pulsing SOS disc (stops under reduced motion), name + wing + room + time, Call / Send security / Resolved. Amber variant `.sos-banner-security` once security is on the way.
- **Prediction chip** (`.predict-chip` + `.predict-ready|ontrack|tight|late`): icon + "Ready by 13:40 · 92%" (+ risk word in the drawer).
- **Presence tag** (`.tile-presence`): person icon "In" / open-door icon "Out 42m" on occupied room tiles.
- **Live line** (`.live-line` + `.live-cleaning|paused|walking|idle|sos`): dot + words in Team Progress.
- **Minibar box / Guest likes** (`.minibar-box`, `.guest-likes`): drawer cards in the `ai-check` family; preferences as brass pills.
- **Autopilot panel** (`.autopilot-panel`, `.autopilot-bar`, `.autopilot-summary`, `.autopilot-feed`): one bar (title · summary line · actions); the summary is a `Collapsible` trigger that opens the rules and the feed (time · move · reason · Undo).
- **Publish state** (`.publish-state` `.publish-done` / `.publish-pending`): one pill with icon + text; the Publish button only shows when there are unpublished changes.
- **Pace pill** (`.pace-pill` `.pace-ok` / `.pace-behind`): attendant status on the Assignment Board, icon + text, with the bar and card border following it (`.assign-behind`).
- **Assignment room chip** (`.assign-chip`): status icon + room number + queue/VIP mark; the start border is the status colour, explained by a `StatusChip` legend above the columns.
- **Morning briefing** (`.briefing-card`): brass-wash card, sun mark, numbered lines typed once per session.
- **Assistant** (`.assistant-trigger`, `.assistant-*`): "Ask Ai" pill next to the bell (glass-navy on the photo); right sheet with chat bubbles, row lists, action buttons, suggestion chips.

## 7·3. Form fields (2026-12-01) · one component per job (PD-10)
Every desktop control comes from `src/components/hms/fields.tsx`, which wraps the shadcn/Radix primitives in `src/components/ui`. Never use a native `<select>`, date, time, number, checkbox or radio input, and never build a look-alike. Missing a control? Add it here first.

| Job | Component | Built on | Notes |
|---|---|---|---|
| Single-line text | `TextField` | `ui/input` | 40px, `--r-sm`. In forms: soft fill; in toolbars: white + hairline. |
| Search / filter box | `SearchField` | `ui/input` | Leading magnifier. |
| Whole number (guests, nights, keys) | `NumberField` | `ui/input` + buttons | − / + steppers, typing still works, min/max clamp. |
| One date | `DateField` | `ui/popover` + `CalendarGrid` | Shows "Wed 23 Sep 2026"; `min`/`max` disable days; `stay` shades the booking's nights. |
| Month grid | `CalendarGrid` | `ui/calendar` (react-day-picker) | Material Symbols chevrons, weeks from Sunday, Thu/Fri marked as weekend-rate nights, today ringed. Also used by the Front Desk date navigator. |
| Time of day | `TimeField` | `SelectField` | 30-min steps by default (15 in follow-up), shown as 3:00 PM. |
| Pick from a list | `SelectField` | `ui/select` (Radix) | Options can carry a muted hint ("ready now") and a group header ("Suite · upgrade"). Values are strings; use "all"/"none", never "". |
| Pick one of a few, shown as cards | `ChoiceCards` | Radix RadioGroup | Visible radio dot + text, never colour alone. Room types, upgrade charge. |
| On / off | `Switch` | `ui/switch` | Label text beside it. |
| Two views of the same data | `Tabs`/`TabsList`/`TabsTrigger` (`ui/tabs`) with `.ds-tabs` / `.ds-tab` | Radix Tabs | Navy active tab, white track + hairline, icon + label, optional red count (`.ds-tab-count`). Front Desk Calendar \| List. |
| Date window on a page | `DateNavigator` (Front Desk) | `CalendarGrid` + `ui/popover` | Segmented earlier · Today · later and a range button. |

Select menus and popovers share `.ds-menu` / `.ds-pop`: card surface, `--r-md`/`--r-lg`, `--shadow-lg`. Focus: orange ring `0 0 0 1px var(--primary), 0 0 0 4px rgb(233 144 35 / .2)`. The `ui/select` icons are Material Symbols (`msym.tsx`), like the rest of the dashboard.

## 7a. Pictures and illustrations
Art lives in `illustrations.tsx`. Scene and room photos are AI-generated WebP files in `src/assets/photos/` (fictional property, no people, no text, no real hotel); pictograms, job pictures and empty states are original inline SVG. Staff avatars show the uploaded photo, else a sample human portrait from randomuser.me (`portraitFor`, same picking rule as Eman's staff app), else the illustrated SVG avatar if the image fails to load. `StaffAvatar` is the only person badge in the app: it is used in the sidebar account menu, the Users cards, the staff phone sign-in grid, the **Housekeeper progress** table rows and the **Assign** columns (`.staff-cell .staff-avatar`, 32px round there). No stock or real hotel imagery, in the juss/brass/mud palette plus a night palette (`--night-*`) for the login and welcome hero.
- **Field staff read little:** on mobile, every list row and choice carries a picture: room thumbnails show the room type and the bed state (messy → in progress → made), checklist items get a pictogram tinted by zone, issue categories, pause and skip reasons get icons, staff pick themselves by illustrated face.
- A picture never replaces words or status: status chips (colour + icon + text) stay next to it.
- Decorative SVG is `aria-hidden`; the text label beside it is the accessible name.
- The Live Board welcome image is `majlis-luxury.jpg`: a generated daylight lounge with refined arcades, tailored sofas and polished finishes. It replaces the rustic night majlis on this screen only; the existing overlay keeps the greeting legible.

## 7b. Staff app language
All staff roles share the housekeeping visual vocabulary: 224px full-photo task cards, 164px shift summaries, 16px item radii, compact headers, segmented filters and idle-restored dock. Inspection and maintenance photo/content primitives live in `mobile-task-card.tsx`; details share a photo header, quiet data rows and 44px inspection controls. Wing room tiles retain separate labelled status dimensions over photography. Sign-in keeps job → face → PIN with the same surfaces and type hierarchy.
Mobile visual refresh: room cards use full-card photography with a semantic contrast overlay, short room/task labels, existing status badges and checklist progress. The shift summary uses `mobile-shift-suite.jpg`, a generated refined daylight suite, also available to mobile Heritage Room photos only. PIN keeps job → face → four digits, with a compact identity row, four masked slots and a 64px keypad. No operational rules changed.
Mobile scroll behavior: standard headers compact from 88px to 56px after scrolling, keeping the title and role visible. The floating dock slides below the screen while scrolling and returns after 240ms idle; hidden navigation is inert. Room cards use a 224px minimum height with unchanged photo overlays and room data. Existing reduced-motion rules suppress these transitions.

- **One language per screen.** English is the default (Gulf housekeeping teams are multinational); Arabic switches the whole staff app to RTL. Never show English and Arabic labels side by side.
- Strings live in `src/lib/mobile-i18n.ts`: `useMobileT()` in pages, `useSharedT()` in shared components (desktop has no provider, so it stays English). Seeded data (room types, wings, checklist items, staff and guest names, notes, event history) has Arabic mappings; text typed by staff stays as typed.
- The choice is a per-device preference (`localStorage["riwaq-mobile-lang"]`), set on the sign-in hero, in Me → Language, or in the presenter panel.
- EN / ع uses two fixed 44px targets in a segmented track. Component-scoped sizing prevents settings-row button rules from stretching the selection; the settings row uses a direction-aware grid.

## 8. States every screen needs
Room drawers use `RoomDrawerHeader` with photographs resolved by the existing floor-to-wing assignment in `wing-photos.ts`. Wings 2–5 (Lagoon, Palm, Dune, Oasis since 2026-11-18; the photo files keep their older names) have distinct generated photographs; wing 1 (Marina) retains the courtyard image. The image fades into the semantic background, with compact room-type/task tags and conditional existing badges. No changes to room assignments or operational state.

Default · loading/skeleton · empty · error with retry · success feedback (toast via sonner).

## 9. Don'ts
No native form controls and no second component for a job the design system already covers (PD-10, §7·3). No card that is not a `Card`, and no raw spacing, radius, border or shadow values on cards (PD-11, §5). No eyebrow/kicker labels above headings, no hero metric-card rows, no progress rings except the one readiness gauge in the welcome hero, no gradient text, no emoji icons, no real hotel logos or photos, no "Demo" labels, no claim that a PMS or server is connected.

## 10. Before merging UI changes
Run `/impeccable critique` (or `polish`) on the changed screen and an Intent accessibility pass (see `AGENTS.md`). Check desktop at 1440px and mobile at 390px.

### Front Desk calendar visual refinement (2026-11-30)
- Full-width divided metrics band instead of separate floating summary cards.
- Date navigation and primary actions on one row; search and filters below; quiet icon/text legend.
- Room column 220px, rows 48px, booking bars 32px, minimum day column 76px. Sticky date and room headers retain context when scrolling.
- Confirmed bookings: semantic info surface and blue inset rail; in-house navy, departing sky, today’s arrivals orange, late arrivals red with icon/text. Today has a navy date badge and faint blue column.
- All changes are presentation-only: booking operations, counts, availability, and status dimensions are unchanged.
