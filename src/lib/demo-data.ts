import type { CategoryId, ExtraLine, RequestLine } from "./guest-services";
import {
  Ban,
  Bed,
  CheckCircle2,
  ClipboardCheck,
  type LucideIcon,
  Moon,
  Sparkles,
  User,
  Wrench,
} from "lucide-react";

/* ───────────────────────── Types ───────────────────────── */

export type RoomStatus =
  | "READY"
  | "AWAITING_INSPECTION"
  | "CLEANING"
  | "DIRTY"
  | "DND"
  | "BLOCKED_OOO"
  | "BLOCKED_OOS"
  | "OCCUPIED";

export type HkStatus = "DIRTY" | "IN_PROGRESS" | "PAUSED" | "CLEAN" | "INSPECTED";
export type Occupancy = "VACANT" | "OCCUPIED";
export type TaskType = "DEPARTURE" | "STAYOVER" | "RECLEAN" | "POST_REPAIR";
/** Same room types as the staff app (EmG38/hotel-hearth-ops). */
export type RoomType = "Standard" | "Deluxe" | "Suite";
/** Dashboard roles are Manager and Front Office only; there is no admin or supervisor (owner, 2026-11-29). */
export type Role = "ATTENDANT" | "MANAGER" | "FRONT_DESK" | "ENGINEER";
export type Persona = "Manager" | "Front Desk" | "Attendant" | "Engineer";
export type Anomaly = "TOO_FAST" | "BULK_TICK" | "NO_START" | "OFFLINE_CONFLICT";
export type Zone =
  | "VENTILATION_WASTE"
  | "LINEN_STRIP"
  | "DUSTING"
  | "BATHROOM"
  | "LINEN_RESTOCK"
  | "FLOOR"
  | "FINAL_AUDIT";

export type Shift = "Morning" | "Evening";
/** A team member. Created and managed from the dashboard (Users page); the staff app signs them in with job → photo → PIN (PD-01).
 * `floors` is unused since supervisors were removed (2026-11-29). `pin` unset means the seeded sample team (any 4 digits sign in). `active: false` hides them from sign-in and assignment. */
export type Staff = {
  id: string;
  name: string;
  initials: string;
  role: Role;
  floors?: number[] | undefined;
  shift?: Shift | undefined;
  phone?: string | undefined;
  /** Dashboard sign-in (manager, front office). */
  email?: string | undefined;
  pin?: string | undefined;
  /** The PIN is still the starting one the manager gave; the staff app asks them to choose their own at sign-in. */
  pinTemp?: boolean | undefined;
  /** Small square portrait (data URL, ~160px) used on the staff sign-in face grid. Unset → illustrated avatar. */
  photo?: string | undefined;
  active?: boolean | undefined;
  createdAt?: number | undefined;
};

export type ChecklistItem = {
  id: string;
  zone: Zone;
  label: string;
  labelAr: string;
  mandatory: boolean;
  photo: boolean;
};

export type ItemResult = {
  status: "DONE" | "SKIPPED";
  by: string;
  at: number;
  photo?: boolean | undefined;
  skipReason?: string | undefined;
};

export type InspectionPoint = {
  id: string;
  zone: "Bedroom" | "Bathroom" | "Amenities" | "Safety & electronics" | "Heritage";
  label: string;
  weight: 1 | 2 | 3;
  critical: boolean;
};

/** Rooms are inspected by the AI photo check (`by: AI_INSPECTOR_ID`), not by a supervisor. */
export const AI_INSPECTOR_ID = "ai";
export const AI_INSPECTOR_NAME = "Ai Vision";
/** The AI that builds and rebalances the daily assignment (autopilot). */
export const AI_PLANNER_ID = "autopilot";
export const AI_PLANNER_NAME = "Ai Autopilot";
/** In-room sensors (presence, minibar trays) and the guest's in-room QR page write events as these actors. */
export const SENSOR_ID = "sensor";
export const GUEST_QR_ID = "guest";

export type Inspection = {
  by: string;
  at: number;
  score: number;
  result: "PASSED" | "FAILED";
  failed: string[];
  note?: string | undefined;
  remote?: boolean | undefined;
  photo?: boolean | undefined;
  /** Housekeeper who took the inspection photo. */
  photoBy?: string | undefined;
  /** Inspection points the AI checked (all passed on a pass). */
  points?: number | undefined;
};

export type Block = { type: "OOO" | "OOS"; reason: string; woId?: string | undefined; since: number };

/** A sensitive heritage element in a room. Care procedures come only from the property's heritage specialist. */
export type HeritageAsset = {
  id: string;
  name: string;
  nameAr: string;
  material: string;
  materialAr: string;
  /** Demo: no procedure has been approved yet, so staff are told not to treat and to report. */
  sopStatus: "AWAITING_SPECIALIST_APPROVAL";
};

export type Room = {
  number: string;
  floor: number;
  type: RoomType;
  occupancy: Occupancy;
  hk: HkStatus;
  taskType: TaskType;
  attendant: string | null;
  items: Record<string, ItemResult>;
  startedAt?: number | undefined;
  completedAt?: number | undefined;
  pausedAt?: number | undefined;
  pauseReason?: string | undefined;
  pausedMinutes: number;
  dnd?: { since: number } | undefined;
  block?: Block | undefined;
  inspections: Inspection[];
  vip?: boolean | undefined;
  queue?: { guest: string; at: number } | undefined;
  arrival?: { guest: string; eta: string } | undefined;
  guest?: string | undefined;
  note?: string | undefined;
  anomalies: Anomaly[];
  refused?: boolean | undefined;
  heritage: HeritageAsset[];
  /** Presence sensor (mmWave + door contact, no camera). Only tracked for occupied rooms. */
  presence?: { inside: boolean; since: number } | undefined;
  /** What the minibar trays reported as taken today. `restocked` once the attendant refilled it; `posted` once reception added it to the bill. */
  minibar?: MinibarLine[] | undefined;
  minibarPosted?: boolean | undefined;
  /** Paid extras from guest requests (food, bathrobe, late checkout…), posted to the bill on delivery. */
  extras?: ExtraLine[] | undefined;
  /** Manager asked for this room next (from an at-risk arrival). */
  rush?: boolean | undefined;
  /** The manager placed this room by hand, so autopilot leaves it where it is. */
  pinned?: boolean | undefined;
};

export type MinibarItem = "water" | "juice" | "soda" | "nuts" | "chocolate" | "dates";
export type MinibarLine = { item: MinibarItem; qty: number; at: number; restocked?: boolean | undefined };
/** Minibar catalogue, prices in QAR. */
export const minibarCatalog: Record<MinibarItem, { label: string; price: number }> = {
  water: { label: "Water", price: 8 },
  juice: { label: "Juice", price: 16 },
  soda: { label: "Soft drink", price: 14 },
  nuts: { label: "Mixed nuts", price: 22 },
  chocolate: { label: "Chocolate", price: 18 },
  dates: { label: "Stuffed dates", price: 28 },
};

export function minibarTotal(lines: MinibarLine[] | undefined) {
  return (lines ?? []).reduce((sum, l) => sum + minibarCatalog[l.item].price * l.qty, 0);
}

export function minibarText(lines: MinibarLine[] | undefined) {
  const totals = new Map<MinibarItem, number>();
  for (const l of lines ?? []) totals.set(l.item, (totals.get(l.item) ?? 0) + l.qty);
  return Array.from(totals, ([item, qty]) => `${qty} ${minibarCatalog[item].label.toLowerCase()}`).join(", ");
}

/** A shared wristband from the dock at the staff entrance, paired to whoever signed in on the phone this shift. */
export type Band = { band: string; pairedAt: number; lastTap?: { room: string; at: number; kind: "in" | "out" } | undefined; nextAt?: number | undefined };

export type SosAlert = {
  id: string;
  staffId: string;
  room: string;
  at: number;
  status: "active" | "security" | "resolved";
  calledAt?: number | undefined;
  securityAt?: number | undefined;
  resolvedAt?: number | undefined;
  resolvedBy?: string | undefined;
};

export type AutopilotMove = {
  id: number;
  at: number;
  room: string;
  from: string | null;
  to: string;
  reason: string;
  undone?: boolean | undefined;
};

export type WorkOrderState = "OPEN" | "ACCEPTED" | "IN_PROGRESS" | "RESOLVED" | "VERIFIED";
export type WorkOrder = {
  id: string;
  room: string;
  category: "Heritage surface" | "Plumbing" | "HVAC" | "Electrical" | "Carpentry" | "Furniture" | "Pest" | "Other";
  urgency: "P1" | "P2" | "P3";
  state: WorkOrderState;
  description: string;
  reportedBy: string;
  assignee: string | null;
  createdAt: number;
  acceptedAt?: number | undefined;
  resolvedAt?: number | undefined;
  resolution?: string | undefined;
  needsCleaning?: boolean | undefined;
};

export type Incident = {
  id: string;
  room: string;
  type: "DAMAGE" | "LOST_FOUND";
  description: string;
  by: string;
  at: number;
};

export type AuditEvent = {
  id: number;
  at: number;
  actor: string | null;
  room?: string | undefined;
  type: string;
  text: string;
  override?: boolean | undefined;
};

export type Settings = {
  inspectionRequired: boolean;
  passScore: number;
  queueSlaMin: number;
  p1AcceptMin: number;
  dndWelfareHours: number;
  targetCredits: number;
};

/* ───────────────────────── Status meta ───────────────────────── */

export const statusMeta: Record<RoomStatus, { label: string; labelAr: string; icon: LucideIcon; className: string }> = {
  READY: { label: "Ready", labelAr: "جاهزة", icon: CheckCircle2, className: "status-ready" },
  AWAITING_INSPECTION: { label: "AI check", labelAr: "فحص الذكاء الاصطناعي", icon: ClipboardCheck, className: "status-inspect" },
  CLEANING: { label: "Cleaning", labelAr: "قيد التنظيف", icon: Sparkles, className: "status-cleaning" },
  DIRTY: { label: "Dirty", labelAr: "غير نظيفة", icon: Bed, className: "status-dirty" },
  DND: { label: "DND", labelAr: "عدم الإزعاج", icon: Moon, className: "status-dnd" },
  BLOCKED_OOO: { label: "Out of order", labelAr: "خارج الخدمة", icon: Wrench, className: "status-blocked hatch" },
  BLOCKED_OOS: { label: "Out of service", labelAr: "خارج الخدمة مؤقتًا", icon: Ban, className: "status-blocked dotted" },
  OCCUPIED: { label: "Occupied", labelAr: "مشغولة", icon: User, className: "status-occupied" },
};

export const hkLabel: Record<HkStatus, string> = {
  DIRTY: "Dirty",
  IN_PROGRESS: "In progress",
  PAUSED: "Paused",
  CLEAN: "Clean",
  INSPECTED: "Inspected",
};

export const taskLabel: Record<TaskType, string> = {
  DEPARTURE: "Departure clean",
  STAYOVER: "Stayover service",
  RECLEAN: "Re-clean",
  POST_REPAIR: "Post-repair clean",
};

export const zoneLabel: Record<Zone, string> = {
  VENTILATION_WASTE: "1 · Heritage check, ventilation & waste",
  LINEN_STRIP: "2 · Linen removal & property check",
  DUSTING: "3 · Dusting & disinfection",
  BATHROOM: "4 · Bathroom",
  LINEN_RESTOCK: "5 · Bed making & restock",
  FLOOR: "6 · Floor care",
  FINAL_AUDIT: "7 · Final audit",
};

export const roomTypeInfo: Record<RoomType, { credits: number; departure: number; stayover: number }> = {
  Standard: { credits: 1, departure: 30, stayover: 15 },
  Deluxe: { credits: 1.3, departure: 38, stayover: 18 },
  Suite: { credits: 2, departure: 55, stayover: 25 },
};

/* ───────────────────────── Property ───────────────────────── */

/** Fictional property used by the prototype. Launch country and property are OPEN decisions (see docs/decision-log.md). */
export const property = {
  name: "Marsa Dhahab",
  nameAr: "مرسى ذهب",
  location: "Heritage District",
  clock: "local time",
};

/** Wings along the shoreline, same names and numbering as the staff app (EmG38/hotel-hearth-ops):
 * wing N holds rooms N01–N20. `floor` on a room is its wing id. */
export const wings: Record<number, { name: string; short: string; nameAr: string }> = {
  1: { name: "Marina Wing", short: "Marina", nameAr: "جناح المرسى" },
  2: { name: "Lagoon Wing", short: "Lagoon", nameAr: "جناح البحيرة" },
  3: { name: "Palm Wing", short: "Palm", nameAr: "جناح النخيل" },
  4: { name: "Dune Wing", short: "Dune", nameAr: "جناح الكثبان" },
  5: { name: "Oasis Wing", short: "Oasis", nameAr: "جناح الواحة" },
};

export function wingLabel(floor: number) {
  return wings[floor]?.name ?? `Wing ${floor}`;
}

export function wingShort(floor: number) {
  return wings[floor]?.short ?? `Wing ${floor}`;
}

/** Example heritage elements. Labels only — never cleaning recipes. */
const heritageCatalog: Omit<HeritageAsset, "sopStatus">[] = [
  { id: "door", name: "Carved wooden door", nameAr: "باب خشبي منقوش", material: "Traditional woodwork", materialAr: "خشب تقليدي" },
  { id: "juss", name: "Gypsum (juss) ornament", nameAr: "زخارف جص", material: "Gypsum ornament", materialAr: "جص" },
  { id: "mud", name: "Mud-plaster wall", nameAr: "جدار مليّس بالطين", material: "Earth / adobe", materialAr: "طين / لبن" },
  { id: "lime", name: "Lime-plaster niche", nameAr: "كوة بالجير", material: "Lime plaster", materialAr: "جير" },
  { id: "coral", name: "Coral-stone wall", nameAr: "جدار من الحجر المرجاني", material: "Coral stone", materialAr: "حجر مرجاني" },
  { id: "sadu", name: "Woven Sadu textile", nameAr: "منسوج سدو", material: "Woven textile", materialAr: "منسوجات" },
  { id: "brass", name: "Antique brass coffee pots", nameAr: "دلال نحاس أثرية", material: "Brass", materialAr: "نحاس" },
  { id: "mashrabiya", name: "Wooden lattice screen", nameAr: "مشربية خشبية", material: "Traditional woodwork", materialAr: "خشب تقليدي" },
];

export const heritageNotice = {
  title: "Heritage elements in this room",
  titleAr: "عناصر تراثية في هذه الغرفة",
  body: "Care procedure awaiting specialist approval. Do not apply products or treatments to these surfaces. Stop and report any crack, moisture, flaking or damage.",
  bodyAr: "إجراء العناية بانتظار اعتماد المتخصص. لا تستخدم أي منتج أو معالجة على هذه الأسطح. توقف وأبلغ عن أي شرخ أو رطوبة أو تقشر أو تلف.",
};

export const pauseReasons = ["Break", "Called to assist", "Missing supplies", "Guest in room"];
export const skipReasons = ["Not applicable", "Out of stock", "Guest belongings", "Other"];
export const issueCategories: WorkOrder["category"][] = ["Heritage surface", "Plumbing", "HVAC", "Electrical", "Carpentry", "Furniture", "Pest", "Other"];

/* ───────────────────────── Staff ───────────────────────── */

export const seedStaff: Staff[] = [
  { id: "ak", name: "Maria Santos", initials: "MS", role: "ATTENDANT", shift: "Morning" },
  { id: "ms", name: "Priya Nair", initials: "PN", role: "ATTENDANT", shift: "Morning" },
  { id: "ya", name: "Salem Al Harthy", initials: "SH", role: "ATTENDANT", shift: "Morning" },
  { id: "ns", name: "Joy Reyes", initials: "JR", role: "ATTENDANT", shift: "Morning" },
  { id: "of", name: "Ramesh Kumar", initials: "RK", role: "ATTENDANT", shift: "Morning" },
  { id: "ln", name: "Nora Al Ghamdi", initials: "NG", role: "ATTENDANT", shift: "Morning" },
  { id: "hm", name: "Grace Mwangi", initials: "GM", role: "ATTENDANT", shift: "Morning" },
  { id: "ks", name: "Tariq Hamdan", initials: "TH", role: "ATTENDANT", shift: "Morning" },
  { id: "rf", name: "Hessa Al Suwaidi", initials: "HS", role: "MANAGER", shift: "Morning" },
  { id: "te", name: "Faisal Al Shehri", initials: "FS", role: "FRONT_DESK", shift: "Morning" },
  { id: "dm", name: "Reem Al Dosari", initials: "RD", role: "FRONT_DESK", shift: "Morning" },
  { id: "fk", name: "Mansoor Al Balushi", initials: "MB", role: "ENGINEER", shift: "Morning" },
  { id: "hf", name: "Yousef Al Kuwari", initials: "YK", role: "ENGINEER", shift: "Morning" },
];

/** Staff member each demo persona acts as. */
export const personaStaff: Record<Persona, string> = {
  Manager: "rf",
  "Front Desk": "te",
  Attendant: "ak",
  Engineer: "fk",
};

/** Housekeeping and maintenance sign in on the staff phone app with a PIN; the others on the dashboard with email. */
export const STAFF_APP_ROLES: Role[] = ["ATTENDANT", "ENGINEER"];
export const signsInOnPhone = (role: Role) => STAFF_APP_ROLES.includes(role);

export const roleLabel: Record<Role, string> = {
  ATTENDANT: "Housekeeper",
  MANAGER: "Operations Manager",
  FRONT_DESK: "Front Office",
  ENGINEER: "Engineer",
};

/* ───────────────────────── Checklists ───────────────────────── */

const item = (id: string, zone: Zone, label: string, labelAr: string, mandatory = true, photo = false): ChecklistItem => ({
  id,
  zone,
  label,
  labelAr,
  mandatory,
  photo,
});

export const seedTemplates: Record<"departure" | "stayover", ChecklistItem[]> = {
  departure: [
    item("d0", "VENTILATION_WASTE", "Heritage check: look for new cracks, moisture or flaking — report, don't treat", "فحص التراث: ابحث عن شروخ أو رطوبة أو تقشر جديد — أبلغ ولا تعالج"),
    item("d1", "VENTILATION_WASTE", "Open windows / run ventilation", "فتح الشبابيك والتهوية", false),
    item("d2", "VENTILATION_WASTE", "Empty all bins & replace liners", "تفريغ السلال وتغيير الأكياس"),
    item("d3", "VENTILATION_WASTE", "Remove trays to service corridor", "إخراج الصواني لممر الخدمة", false),
    item("d4", "LINEN_STRIP", "Strip bed linen & towels", "إزالة المفارش والفوط"),
    item("d5", "LINEN_STRIP", "Inspect mattress for stains / bed bugs", "فحص المرتبة من البقع والحشرات"),
    item("d6", "LINEN_STRIP", "Check drawers, safe & under bed", "فحص الأدراج والخزنة وأسفل السرير"),
    item("d7", "DUSTING", "Dust high to low: fixtures to furniture", "إزالة الغبار من الأعلى للأسفل"),
    item("d8", "DUSTING", "Disinfect remote, phone, switches, handles", "تعقيم الريموت والتليفون والمفاتيح والمقابض"),
    item("d9", "BATHROOM", "Disinfect toilet", "تعقيم المرحاض"),
    item("d10", "BATHROOM", "Clean sink & vanity", "تنظيف الحوض والرخامة", true, true),
    item("d11", "BATHROOM", "Clean shower / tub & glass", "تنظيف الدش والبانيو والزجاج"),
    item("d12", "BATHROOM", "Polish mirrors & chrome", "تلميع المرايا والكروم", false),
    item("d13", "LINEN_RESTOCK", "Make bed to brand standard", "ترتيب السرير حسب المعيار", true, true),
    item("d14", "LINEN_RESTOCK", "Restock toiletries & towels", "استكمال مستلزمات الحمام والفوط"),
    item("d15", "LINEN_RESTOCK", "Restock coffee & water", "استكمال القهوة والمياه", false),
    item("d16", "FLOOR", "Vacuum rugs & carpets (not antique textiles)", "كنس السجاد بالمكنسة (عدا المنسوجات الأثرية)"),
    item("d17", "FLOOR", "Mop hard floors", "مسح الأرضيات"),
    item("d18", "FINAL_AUDIT", "Check all light bulbs", "فحص كل اللمبات"),
    item("d19", "FINAL_AUDIT", "Set HVAC to eco mode", "ضبط التكييف على الوضع الاقتصادي", false),
    item("d20", "FINAL_AUDIT", "Align drapes & furniture", "ترتيب الستائر والأثاث", false),
    item("d21", "FINAL_AUDIT", "Fragrance only if guest consented — no open flame", "التعطير بموافقة الضيف فقط — بدون لهب مكشوف", false),
    item("d22", "FINAL_AUDIT", "Lock door securely", "قفل الباب بإحكام"),
  ],
  stayover: [
    item("s0", "VENTILATION_WASTE", "Heritage check: look for new cracks, moisture or flaking — report, don't treat", "فحص التراث: ابحث عن شروخ أو رطوبة أو تقشر جديد — أبلغ ولا تعالج"),
    item("s1", "VENTILATION_WASTE", "Empty bins & replace liners", "تفريغ السلال وتغيير الأكياس"),
    item("s2", "LINEN_STRIP", "Replace used towels", "تغيير الفوط المستعملة"),
    item("s3", "DUSTING", "Wipe surfaces & high-touch points", "مسح الأسطح ونقاط اللمس"),
    item("s4", "BATHROOM", "Clean toilet, sink & shower", "تنظيف المرحاض والحوض والدش"),
    item("s5", "LINEN_RESTOCK", "Make bed", "ترتيب السرير", true, true),
    item("s6", "LINEN_RESTOCK", "Restock toiletries", "استكمال مستلزمات الحمام"),
    item("s7", "LINEN_RESTOCK", "Restock coffee & water", "استكمال القهوة والمياه", false),
    item("s8", "FLOOR", "Vacuum traffic areas", "كنس الممرات", false),
    item("s9", "FINAL_AUDIT", "Tidy guest belongings (don't move valuables)", "ترتيب متعلقات الضيف دون تحريك الثمين", false),
    item("s10", "FINAL_AUDIT", "Lock door securely", "قفل الباب بإحكام"),
  ],
};

export function templateKey(taskType: TaskType): "departure" | "stayover" {
  return taskType === "STAYOVER" ? "stayover" : "departure";
}

/* ───────────────────────── Inspection template ───────────────────────── */

const pt = (id: string, zone: InspectionPoint["zone"], label: string, weight: 1 | 2 | 3, critical = false): InspectionPoint => ({
  id,
  zone,
  label,
  weight,
  critical,
});

export const inspectionPoints: InspectionPoint[] = [
  pt("i1", "Bedroom", "Bed made to standard, no wrinkles", 3),
  pt("i2", "Bedroom", "Linen clean, no hair or stains", 3, true),
  pt("i3", "Bedroom", "Surfaces dust-free", 2),
  pt("i4", "Bedroom", "Floor / carpet clean", 2),
  pt("i5", "Bedroom", "Drapes & furniture aligned", 1),
  pt("i6", "Bathroom", "Toilet sanitized", 3, true),
  pt("i7", "Bathroom", "Sink & vanity spotless", 2),
  pt("i8", "Bathroom", "Shower / tub & glass clean", 2),
  pt("i9", "Bathroom", "Mirrors & chrome polished", 1),
  pt("i10", "Bathroom", "Towels complete & folded", 2),
  pt("i11", "Amenities", "Toiletries complete", 2),
  pt("i12", "Amenities", "Coffee, tea & water stocked", 1),
  pt("i13", "Amenities", "Minibar checked", 1),
  pt("i14", "Amenities", "Welcome items placed", 1),
  pt("i15", "Amenities", "Stationery & collateral", 1),
  pt("i16", "Safety & electronics", "TV & remote working", 2),
  pt("i17", "Safety & electronics", "All lights working", 2),
  pt("i18", "Safety & electronics", "AC set & working", 2),
  pt("i19", "Safety & electronics", "Safe open & empty", 3, true),
  pt("i20", "Safety & electronics", "Door lock & chain secure", 3, true),
  pt("i21", "Heritage", "Heritage elements undisturbed; any new damage reported", 3, true),
];

export function scoreInspection(results: Record<string, boolean>) {
  let total = 0;
  let got = 0;
  let criticalFail = false;
  for (const point of inspectionPoints) {
    total += point.weight;
    if (results[point.id] !== false) got += point.weight;
    if (point.critical && results[point.id] === false) criticalFail = true;
  }
  return { score: Math.round((got / total) * 1000) / 10, criticalFail };
}

/* ───────────────────────── Time helpers ───────────────────────── */

/** Demo business clock starts at 11:00. Times are minutes since midnight (negative = yesterday). */
export const DEMO_START = 11 * 60;

export function fmtTime(minutes: number | undefined) {
  if (minutes === undefined) return "—";
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const text = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return minutes < 0 ? `Yesterday ${text}` : text;
}

export function fmtDuration(minutes: number | undefined) {
  if (minutes === undefined || Number.isNaN(minutes)) return "—";
  const m = Math.max(0, Math.round(minutes));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
}

/* ───────────────────────── Seed ───────────────────────── */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const guests = [
  "Mr. Abdullah Al Rashid",
  "Ms. Claire Dubois",
  "Mr. Wei Zhang",
  "Mrs. Maryam Al Mansoori",
  "Mr. Luca Bianchi",
  "Ms. Emma Clark",
  "Dr. Hamad Al Thani",
  "Mrs. Latifa Al Kaabi",
  "Mr. John Carter",
  "Ms. Yuki Tanaka",
  "Sheikh Saud Al Sabah",
  "Mrs. Sofia Lopez",
];

type Planned = "READY" | "AWAITING" | "CLEANING" | "DIRTY" | "OCC_CLEAN" | "OCC_DIRTY" | "DND" | "OOO" | "OOS";

/** A guest request reception sends to housekeeping. Same types and states as the staff app's GuestRequest
 * (EmG38/hotel-hearth-ops): the room attendant acknowledges and completes it on the phone; reception only sees the status. */
/** "emergency" = the guest pressed Emergency on the room page: it goes to the manager / security, never to housekeeping. */
export type GuestRequestType = "towels" | "amenities" | "late_checkout" | "housekeeping" | "clean_now" | "other" | "dining" | "repair" | "front_desk" | "emergency";
export type GuestRequestStatus = "pending" | "acknowledged" | "completed" | "cancelled";
export type GuestRequest = {
  id: string;
  room: string;
  type: GuestRequestType;
  note: string;
  requestedAt: number;
  requestedBy: string;
  status: GuestRequestStatus;
  assignedTo: string | null;
  acknowledgedAt?: number | undefined;
  completedAt?: number | undefined;
  urgent?: boolean | undefined;
  /** "guest" = sent by the guest from the in-room QR page; reception otherwise. */
  source?: "reception" | "guest" | undefined;
  /** Items and how many, from the in-room QR catalogue (`guest-services.ts`). Staff see these, never prices. */
  items?: RequestLine[] | undefined;
  /** QR page category; front_office requests go to reception, not the attendant. */
  category?: CategoryId | undefined;
};

export const guestRequestLabel: Record<GuestRequestType, string> = {
  towels: "Extra towels",
  amenities: "Amenities",
  late_checkout: "Late checkout",
  housekeeping: "Extra housekeeping",
  clean_now: "Clean my room now",
  other: "Other",
  dining: "In-room dining",
  repair: "Something not working",
  front_desk: "Front desk",
  emergency: "Guest emergency",
};

/** A booking taken by reception (phone, email, walk-in). Same core fields as the staff app's Reservation
 * (EmG38/hotel-hearth-ops): code, guestName, roomType, nights, guests, expectedCheckIn/Out, status, roomId, vip.
 * Dates are ISO days; the demo's "today" is DEMO_DATE. */
export type ReservationStatus = "expected" | "checked_in" | "checked_out" | "no_show" | "cancelled";
export type PaymentMethod = "Card" | "Cash" | "Company";
export type FollowUpOutcome = "coming" | "no_answer" | "cancelled" | "no_show";
export type FollowUp = { at: number; by: string; outcome: FollowUpOutcome; note?: string | undefined; newTime?: string | undefined };
export type Reservation = {
  id: string;
  code: string;
  guestName: string;
  phone: string;
  email?: string | undefined;
  roomType: RoomType;
  guests: number;
  arrivalDate: string;
  nights: number;
  expectedCheckIn: string;
  expectedCheckOut: string;
  status: ReservationStatus;
  roomId: string | null;
  vip: boolean;
  source: "Phone" | "Email" | "Walk-in" | "Website";
  notes?: string | undefined;
  createdBy: string;
  followUps: FollowUp[];
  /** Returning guest: number of past stays and what they asked for before (guest preference memory). */
  stays?: number | undefined;
  prefs?: string[] | undefined;
  /** The room type the guest pays for. Differs from roomType after a complimentary upgrade. Defaults to roomType. */
  priceType?: RoomType | undefined;
  /** How the stay is guaranteed at booking, then how it is settled at check-in. */
  payment?: PaymentMethod | undefined;
  idNumber?: string | undefined;
  keys?: number | undefined;
  checkedInAt?: number | undefined;
  checkedOutAt?: number | undefined;
  /** What changed on this booking and who changed it (dates, room, upgrade, check-in, check-out). */
  history?: { at: number; by: string; text: string }[] | undefined;
};

/** Best available rate per night in QAR, rates include service charge and taxes. Thursday and Friday nights are 15% higher. */
export const ROOM_RATES: Record<RoomType, number> = { Standard: 950, Deluxe: 1400, Suite: 2600 };
export const ROOM_TYPES: RoomType[] = ["Standard", "Deluxe", "Suite"];

export function isWeekendNight(iso: string) {
  const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return dow === 4 || dow === 5;
}

export function nightlyRate(type: RoomType, iso: string) {
  const base = ROOM_RATES[type];
  return isWeekendNight(iso) ? Math.round((base * 1.15) / 10) * 10 : base;
}

/** The nights of a stay as ISO days (the night of the arrival day up to the night before departure). */
export function stayNights(arrival: string, nights: number) {
  return Array.from({ length: Math.max(0, nights) }, (_, i) => addDays(arrival, i));
}

export function stayTotal(type: RoomType, arrival: string, nights: number) {
  return stayNights(arrival, nights).reduce((sum, d) => sum + nightlyRate(type, d), 0);
}

export function fmtQar(n: number) {
  return `QAR ${Math.round(n).toLocaleString("en-US")}`;
}

/** Whole days from a to b (ISO days). */
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}

export const DEMO_DATE = "2026-09-23";
/** Minutes after the expected arrival time before reception is asked to follow up. Starting value, configurable later. */
export const FOLLOW_UP_GRACE_MIN = 30;

export const followUpLabel: Record<FollowUpOutcome, string> = {
  coming: "Reached · still coming",
  no_answer: "No answer",
  cancelled: "Guest cancelled",
  no_show: "Marked no-show",
};

export function fmtDay(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type SeedState = {
  rooms: Room[];
  staff: Staff[];
  templates: Record<"departure" | "stayover", ChecklistItem[]>;
  workOrders: WorkOrder[];
  incidents: Incident[];
  events: AuditEvent[];
  settings: Settings;
  resolvedEscalations: string[];
  published: boolean;
  requests: GuestRequest[];
  reservations: Reservation[];
  bands: Record<string, Band>;
  sos: SosAlert[];
  autopilot: { on: boolean; lastRebalance: number; moves: AutopilotMove[] };
  engineMinute: number;
};

function staffName(id: string) {
  return seedStaff.find((p) => p.id === id)?.name ?? id;
}

const PREFS: string[][] = [
  ["Arabic coffee and dates on arrival", "Extra pillows", "Room at 22°C"],
  ["No fragrance in the room", "Feather-free bedding"],
  ["Prayer mat and Qibla card", "Quiet side, away from the pool"],
  ["Sparkling water in the minibar", "Late turndown after 21:00"],
  ["Firm pillows", "Fresh fruit, no chocolate"],
];

export function buildSeed(): SeedState {
  const rand = mulberry32(20260923);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)] as T;
  const events: AuditEvent[] = [];
  let eventId = 1;
  const log = (at: number, actor: string | null, room: string | undefined, type: string, text: string) =>
    events.push({ id: eventId++, at, actor, room, type, text });

  const plan: Planned[] = [
    ...Array<Planned>(34).fill("READY"),
    ...Array<Planned>(8).fill("AWAITING"),
    ...Array<Planned>(10).fill("CLEANING"),
    ...Array<Planned>(22).fill("DIRTY"),
    ...Array<Planned>(8).fill("OCC_CLEAN"),
    ...Array<Planned>(12).fill("OCC_DIRTY"),
    ...Array<Planned>(3).fill("DND"),
    "OOO",
    "OOO",
    "OOS",
  ];
  // Deterministic shuffle so statuses are spread across floors.
  for (let i = plan.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [plan[i], plan[j]] = [plan[j] as Planned, plan[i] as Planned];
  }

  const attendants = seedStaff.filter((s) => s.role === "ATTENDANT");
  const rooms: Room[] = Array.from({ length: 100 }, (_, index) => {
    const floor = Math.floor(index / 20) + 1;
    const position = (index % 20) + 1;
    // Same split as the staff app: rooms 01–12 Standard, 13–17 Deluxe, 18–20 Suite in every wing.
    const type: RoomType = position >= 18 ? "Suite" : position >= 13 ? "Deluxe" : "Standard";
    // Suites and every third room carry one or two heritage elements.
    const heritage: HeritageAsset[] =
      type === "Suite" || position % 3 === 0
        ? [heritageCatalog[(index * 7) % heritageCatalog.length], ...(type === "Suite" ? [heritageCatalog[(index * 7 + 3) % heritageCatalog.length]] : [])]
            .filter((a): a is Omit<HeritageAsset, "sopStatus"> => Boolean(a))
            .map((a) => ({ ...a, sopStatus: "AWAITING_SPECIALIST_APPROVAL" as const }))
        : [];
    return {
      number: `${floor}${String(position).padStart(2, "0")}`,
      floor,
      type,
      occupancy: "VACANT",
      hk: "DIRTY",
      taskType: "DEPARTURE",
      attendant: attendants[Math.min(7, Math.floor((index * 8) / 100))]?.id ?? null,
      items: {},
      pausedMinutes: 0,
      inspections: [],
      anomalies: [],
      heritage,
    };
  });

  const planOf = new Map(rooms.map((room, i) => [room.number, plan[i] as Planned]));
  const byPlan = (p: Planned) => rooms.filter((r) => planOf.get(r.number) === p);

  log(7 * 60 + 2, null, undefined, "BANDS_PAIRED", "8 wristbands paired at the staff entrance dock");
  log(7 * 60 + 30, AI_PLANNER_ID, undefined, "ASSIGNMENTS_PUBLISHED", "Autopilot built today's plan · 8 attendants · balanced by credits, wing and VIP arrivals · published");

  const fillItems = (room: Room, from: number, to: number, fraction = 1, bulk = false) => {
    const list = seedTemplates[templateKey(room.taskType)];
    const count = Math.round(list.length * fraction);
    list.slice(0, count).forEach((it, i) => {
      const at = Math.min(DEMO_START - 1, bulk ? to - 1 : from + Math.round(((to - from) * (i + 1)) / (list.length + 1)));
      if (!it.mandatory && fraction === 1 && rand() < 0.12) {
        room.items[it.id] = { status: "SKIPPED", by: room.attendant ?? "ak", at, skipReason: pick(["Not applicable", "Out of stock"]) };
      } else {
        room.items[it.id] = { status: "DONE", by: room.attendant ?? "ak", at, photo: it.photo || undefined };
      }
    });
  };

  // Stayover rooms & check-outs
  for (const room of rooms) {
    const p = planOf.get(room.number);
    if (p === "OCC_CLEAN" || p === "OCC_DIRTY" || p === "DND") {
      room.occupancy = "OCCUPIED";
      room.taskType = "STAYOVER";
      room.guest = guests[Number(room.number) % guests.length];
    }
    if (p === "DIRTY" || p === "READY" || p === "AWAITING" || p === "CLEANING") {
      log(6 * 60 + 40 + Math.floor(rand() * 60), "te", room.number, "CHECKED_OUT", `Guest checked out of room ${room.number}`);
    }
  }

  // Each attendant's day is planned backwards from the 11:00 demo clock so every
  // start/finish time is in the past and in-progress rooms started recently.
  let bulkUsed = false;
  for (const attendant of attendants) {
    const mine = rooms.filter((r) => r.attendant === attendant.id);
    const order: Planned[] = ["READY", "OCC_CLEAN", "AWAITING", "CLEANING"];
    const steps = order.flatMap((phase) =>
      mine
        .filter((r) => planOf.get(r.number) === phase)
        .map((room) => {
          const info = roomTypeInfo[room.type];
          const std = room.taskType === "STAYOVER" ? info.stayover : info.departure;
          const fastSlot = phase === "READY" && ["ya", "ln"].includes(attendant.id) && !mine.some((r) => r.anomalies.includes("TOO_FAST"));
          if (fastSlot) room.anomalies.push("TOO_FAST");
          const fraction = 0.3 + rand() * 0.5;
          const duration = phase === "CLEANING" ? Math.round(std * fraction) : fastSlot ? 9 : Math.round(std * (0.85 + rand() * 0.3));
          return { room, phase, std, duration, fraction, gap: phase === "CLEANING" ? 0 : 4 + Math.floor(rand() * 6) };
        }),
    );
    const total = steps.reduce((sum, st) => sum + st.duration + st.gap, 0);
    const squeeze = Math.min(1, (DEMO_START - 3 - (7 * 60 + 5)) / Math.max(1, total));
    let cursor = Math.max(7 * 60 + 5, DEMO_START - 3 - Math.round(total * squeeze));
    for (const { room, phase, fraction, gap, duration: plannedDuration } of steps) {
      const duration = Math.max(phase === "CLEANING" ? 6 : 8, Math.round(plannedDuration * squeeze));
      room.startedAt = cursor;
      log(cursor, attendant.id, room.number, "CLEAN_STARTED", "Started cleaning");
      if (phase === "CLEANING") {
        fillItems(room, cursor, cursor + duration, fraction);
        room.hk = "IN_PROGRESS";
        cursor += duration;
        continue;
      }
      {
        const bulk = phase === "AWAITING" && !bulkUsed && attendant.id !== "ak";
        if (bulk) {
          bulkUsed = true;
          room.anomalies.push("BULK_TICK");
        }
        fillItems(room, cursor, cursor + duration, 1, bulk);
        room.completedAt = cursor + duration;
        room.hk = "CLEAN";
        log(room.completedAt, attendant.id, room.number, "CLEAN_COMPLETED", `Marked clean · ${duration} min`);
        {
          // The housekeeper's photo is the inspection: the AI passes the room a minute later.
          const at = Math.min(DEMO_START - 2, room.completedAt + 1);
          const score = 95 + Math.round(rand() * 4);
          room.inspections.push({ by: AI_INSPECTOR_ID, at, score, result: "PASSED", failed: [], photo: true, photoBy: attendant.id, points: inspectionPoints.length });
          room.hk = "INSPECTED";
          log(at, AI_INSPECTOR_ID, room.number, "AI_INSPECTION_PASSED", `AI photo inspection passed · ${score}/100 · ${inspectionPoints.length}/${inspectionPoints.length} points`);
        }
        cursor = room.completedAt + gap;
      }
    }
  }

  // Pauses
  byPlan("CLEANING").slice(0, 2).forEach((room, i) => {
    room.hk = "PAUSED";
    room.pausedAt = Math.max((room.startedAt ?? DEMO_START - 20) + 4, DEMO_START - 12 - i * 9);
    room.pauseReason = i === 0 ? "Break" : "Missing supplies";
    log(room.pausedAt, room.attendant, room.number, "CLEAN_PAUSED", `Paused · ${room.pauseReason}`);
  });

  // Offline conflict anomaly
  const offline = byPlan("READY").find((r) => r.anomalies.length === 0 && r.attendant === "ks") ?? byPlan("READY").find((r) => r.anomalies.length === 0 && r.attendant !== "ak");
  if (offline) {
    offline.anomalies.push("OFFLINE_CONFLICT");
    log((offline.completedAt ?? 600) + 1, null, offline.number, "SYNC_CONFLICT", "Offline ticks synced after room was reassigned · kept with conflict flag");
  }

  // DND
  byPlan("DND").forEach((room, i) => {
    room.dnd = { since: i === 0 ? -20 * 60 : 9 * 60 + 10 * i };
    log(Math.max(room.dnd.since, 7 * 60 + 50), room.attendant, room.number, "DND_FLAGGED", "Do Not Disturb sign on door");
  });

  // Queue rooms & VIP arrivals
  // Queue a room that is being cleaned now so its 15-min SLA is still running at 11:00.
  const queued = byPlan("CLEANING")
    .filter((r) => !r.anomalies.length && r.hk === "IN_PROGRESS")
    .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))[0];
  if (queued) {
    queued.queue = { guest: "Mr. Abdullah Al Rashid", at: DEMO_START - 8 };
    queued.arrival = { guest: "Mr. Abdullah Al Rashid", eta: "Waiting in lobby" };
    log(queued.queue.at, "te", queued.number, "QUEUE_ADDED", "Guest queued · Mr. Abdullah Al Rashid waiting");
  }
  const queuedDirty = byPlan("DIRTY")[4];
  if (queuedDirty) {
    queuedDirty.queue = { guest: "Ms. Claire Dubois", at: DEMO_START - 5 };
    queuedDirty.arrival = { guest: "Ms. Claire Dubois", eta: "Waiting in lobby" };
    log(queuedDirty.queue.at, "dm", queuedDirty.number, "QUEUE_ADDED", "Guest queued · Ms. Claire Dubois waiting");
  }
  byPlan("DIRTY").slice(6, 8).forEach((room, i) => {
    room.vip = true;
    room.arrival = { guest: i === 0 ? "Mrs. Maryam Al Mansoori" : "Mr. Luca Bianchi", eta: i === 0 ? "13:00" : "14:30" };
    room.note = i === 0 ? "VIP · Arabic coffee welcome · anniversary" : "VIP · late check-in, prefers 21°C";
  });
  byPlan("READY").slice(0, 10).forEach((room, i) => {
    room.arrival = { guest: guests[(i + 5) % guests.length] as string, eta: `${13 + (i % 5)}:${i % 2 ? "30" : "00"}` };
  });

  // New check-outs not yet assigned
  byPlan("DIRTY").slice(10, 15).forEach((room) => {
    room.attendant = null;
  });

  // Blocks & work orders
  const workOrders: WorkOrder[] = [];
  const [ooo1, ooo2] = byPlan("OOO");
  const [oos] = byPlan("OOS");
  if (ooo1) {
    workOrders.push({ id: "WO-1041", room: ooo1.number, category: "Plumbing", urgency: "P1", state: "ACCEPTED", description: "Bathroom sink leaking under vanity", reportedBy: ooo1.attendant ?? "ak", assignee: "fk", createdAt: 9 * 60 + 5, acceptedAt: 9 * 60 + 12 });
    ooo1.block = { type: "OOO", reason: "P1 Plumbing — sink leak", woId: "WO-1041", since: 9 * 60 + 5 };
    log(9 * 60 + 5, ooo1.attendant, ooo1.number, "WORK_ORDER_CREATED", "P1 Plumbing reported → room Out of Order");
    log(9 * 60 + 12, "fk", ooo1.number, "WO_ACCEPTED", "Mansoor Al Balushi accepted WO-1041");
  }
  if (ooo2) {
    workOrders.push({ id: "WO-1042", room: ooo2.number, category: "HVAC", urgency: "P1", state: "OPEN", description: "AC not cooling, error E4 on thermostat", reportedBy: ooo2.attendant ?? "ak", assignee: null, createdAt: 10 * 60 + 20 });
    ooo2.block = { type: "OOO", reason: "P1 HVAC — AC failure", woId: "WO-1042", since: 10 * 60 + 20 };
    log(10 * 60 + 20, ooo2.attendant, ooo2.number, "WORK_ORDER_CREATED", "P1 HVAC reported → room Out of Order");
  }
  if (oos) {
    workOrders.push({ id: "WO-1043", room: oos.number, category: "Furniture", urgency: "P3", state: "OPEN", description: "Desk chair wheel broken", reportedBy: oos.attendant ?? "ak", assignee: "hf", createdAt: 8 * 60 + 40 });
    oos.block = { type: "OOS", reason: "P3 Furniture — chair", woId: "WO-1043", since: 8 * 60 + 40 };
    log(8 * 60 + 40, oos.attendant, oos.number, "WORK_ORDER_CREATED", "P3 Furniture reported → room Out of Service");
  }
  for (const r of [ooo1, ooo2, oos]) if (r) r.attendant = null;

  // Heritage report: work stopped in the affected area only; no automatic room block (triage decides).
  const heritageRoom = byPlan("DIRTY").find((r) => r.heritage.length && !r.block && !r.vip && !r.queue);
  if (heritageRoom) {
    const asset = heritageRoom.heritage[0] as HeritageAsset;
    workOrders.push({
      id: "WO-1044",
      room: heritageRoom.number,
      category: "Heritage surface",
      urgency: "P2",
      state: "OPEN",
      description: `${asset.name}: new flaking noticed — work stopped in that area, awaiting heritage specialist review`,
      reportedBy: heritageRoom.attendant ?? "ak",
      assignee: null,
      createdAt: 9 * 60 + 40,
    });
    heritageRoom.note = `Heritage report WO-1044 · avoid the ${asset.name.toLowerCase()} until reviewed`;
    log(9 * 60 + 40, heritageRoom.attendant, heritageRoom.number, "WORK_ORDER_CREATED", `Heritage surface reported · ${asset.name} · awaiting specialist review`);
  }

  // Incidents
  const incidents: Incident[] = [];
  const dmg = byPlan("CLEANING")[5];
  if (dmg) {
    incidents.push({ id: "INC-2026-0012", room: dmg.number, type: "DAMAGE", description: "Wine stain on armchair (2 photos)", by: dmg.attendant ?? "ak", at: (dmg.startedAt ?? 600) + 1 });
    log((dmg.startedAt ?? 600) + 1, dmg.attendant, dmg.number, "DAMAGE_REPORTED", "Damage reported before cleaning · wine stain on armchair");
  }
  const lf = byPlan("READY")[12];
  if (lf) {
    incidents.push({ id: "LF-2026-0042", room: lf.number, type: "LOST_FOUND", description: "Phone charger found in bedside drawer", by: lf.attendant ?? "ak", at: (lf.startedAt ?? 540) + 6 });
    log((lf.startedAt ?? 540) + 6, lf.attendant, lf.number, "LOST_FOUND_LOGGED", "Found item logged · phone charger");
  }

  // Presence sensors and minibar trays on occupied rooms.
  for (const room of rooms) {
    if (room.occupancy !== "OCCUPIED") continue;
    const inside = !!room.dnd || rand() < 0.45;
    const since = inside ? 6 * 60 + Math.floor(rand() * 240) : 8 * 60 + 30 + Math.floor(rand() * 140);
    room.presence = { inside, since };
    if (!inside) log(since, SENSOR_ID, room.number, "SENSOR_PRESENCE", "Guest left the room · free for service");
    if (rand() < 0.55) {
      const items: MinibarItem[] = ["water", "water", "juice", "soda", "nuts", "chocolate", "dates"];
      const lines: MinibarLine[] = [];
      const n = 1 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const item = pick(items);
        const at = 7 * 60 + Math.floor(rand() * 200);
        const found = lines.find((l) => l.item === item);
        if (found) found.qty += 1;
        else lines.push({ item, qty: 1, at });
      }
      room.minibar = lines;
      log(Math.max(...lines.map((l) => l.at)), SENSOR_ID, room.number, "MINIBAR_TAKEN", `Minibar · ${minibarText(lines)} taken`);
    }
  }

  // Shared wristbands, paired to each attendant when they signed in at 07:00.
  const bands: Record<string, Band> = {};
  attendants.forEach((a, i) => {
    bands[a.id] = { band: `WB-${String(((i * 5 + 3) % 12) + 1).padStart(2, "0")}`, pairedAt: 7 * 60 + 2 + i };
    const current = rooms.find((r) => r.attendant === a.id && (r.hk === "IN_PROGRESS" || r.hk === "PAUSED"));
    if (current?.startedAt !== undefined) bands[a.id]!.lastTap = { room: current.number, at: current.startedAt, kind: "in" };
  });

  // Two rebalances autopilot already made this morning.
  const moves: AutopilotMove[] = [];
  const movable = byPlan("DIRTY").filter((r) => r.attendant && !r.queue && !r.vip);
  [movable[1], movable[8]].forEach((r, i) => {
    if (!r?.attendant) return;
    const others = attendants.filter((a) => a.id !== r.attendant);
    const from = others[(i * 3 + 1) % others.length]!;
    const at = i === 0 ? 9 * 60 + 40 : 10 * 60 + 25;
    const reason = `${from.name.split(" ")[0]} was ${i === 0 ? 25 : 18} min behind`;
    moves.push({ id: i + 1, at, room: r.number, from: from.id, to: r.attendant, reason });
    log(at, AI_PLANNER_ID, r.number, "ROOM_REASSIGNED", `Autopilot moved from ${from.name} to ${staffName(r.attendant)} · ${reason}`);
  });

  events.sort((a, b) => a.at - b.at || a.id - b.id);

  return {
    rooms,
    staff: seedStaff,
    templates: seedTemplates,
    workOrders,
    incidents,
    events,
    settings: { inspectionRequired: true, passScore: 90, queueSlaMin: 15, p1AcceptMin: 10, dndWelfareHours: 24, targetCredits: 16 },
    resolvedEscalations: [],
    published: true,
    requests: seedRequests(rooms),
    reservations: seedReservations(rooms),
    bands,
    sos: [],
    autopilot: { on: true, lastRebalance: DEMO_START, moves },
    engineMinute: DEMO_START,
  };
}

const FIRST = [
  ["Mr.", "Omar"], ["Ms.", "Nadia"], ["Mr.", "Thomas"], ["Mrs.", "Reem"], ["Mr.", "Kenji"], ["Ms.", "Hannah"], ["Dr.", "Salem"], ["Mrs.", "Priya"],
  ["Mr.", "Marco"], ["Ms.", "Leila"], ["Mr.", "Ahmed"], ["Mrs.", "Olivia"], ["Mr.", "Yousef"], ["Ms.", "Ines"], ["Mr.", "David"], ["Mrs.", "Noura"],
  ["Mr.", "Rashid"], ["Ms.", "Chloe"], ["Mr.", "Hassan"], ["Mrs.", "Anna"], ["Mr.", "Sultan"], ["Ms.", "Mei"], ["Mr.", "Patrick"], ["Mrs.", "Fatma"],
] as const;
const LAST = ["Al Kuwari", "Schmidt", "Al Hajri", "Okafor", "Haddad", "Novak", "Al Mahmoud", "Fernandes", "Kim", "Al Sulaiti", "Moreau", "Rahimi", "Petrov", "Al Ansari", "Walsh", "Nakamura", "Al Mannai", "Costa", "Ibrahim", "Lindqvist", "Al Naimi", "Brennan", "Saleh", "Varga", "Al Mazrouei", "Dubois", "Tanaka", "Al Emadi", "Rossi", "Mensah", "Al Marzouqi", "Hughes"];
const NOTES = ["Airport pick-up booked", "Celebrating a birthday", "Business trip · invoice to company", "Honeymoon", "Baby cot in room", "Late flight, arrives after 22:00", "Sea view if possible", "Allergic to nuts"];

function seedReservations(rooms: Room[]): Reservation[] {
  const rand = mulberry32(48210);
  const list: Reservation[] = [];
  let n = 48210;
  let nameIdx = 0;
  const used = new Set<string>(guests);
  const newName = () => {
    for (let tries = 0; ; tries++) {
      const [title, first] = FIRST[nameIdx % FIRST.length]!;
      const last = LAST[(nameIdx * 7 + Math.floor(nameIdx / FIRST.length)) % LAST.length]!;
      nameIdx += 1;
      const name = `${title} ${first} ${last}`;
      if (!used.has(name) || tries > 800) {
        used.add(name);
        return name;
      }
    }
  };
  const phone = (i: number) => `+974 55${String(10 + (i % 90)).padStart(2, "0")} ${String(1000 + i * 137).slice(-4)}`;
  const sources: Reservation["source"][] = ["Website", "Phone", "Email", "Website", "Walk-in"];
  const add = (r: Omit<Reservation, "id" | "code" | "followUps" | "createdBy" | "expectedCheckOut" | "phone"> & { expectedCheckOut?: string; phone?: string }) => {
    n += 1;
    list.push({ expectedCheckOut: "12:00", phone: phone(n - 48210), ...r, id: `res-${n}`, code: `MD-${n}`, createdBy: n % 2 ? "te" : "dm", followUps: [] });
  };
  /** First night each room is free from, so seeded stays never overlap. */
  const freeFrom = new Map<string, string>();

  // Guests who checked out this morning: their rooms are the departure cleans on the board.
  rooms
    .filter((r) => r.occupancy === "VACANT" && !r.block)
    .forEach((r, i) => {
      const nights = 1 + (i % 4);
      add({ guestName: newName(), roomType: r.type, guests: 1 + (i % 3), arrivalDate: addDays(DEMO_DATE, -nights), nights, expectedCheckIn: "15:00", status: "checked_out", roomId: r.number, vip: false, source: sources[i % sources.length]!, payment: i % 3 ? "Card" : "Cash", checkedOutAt: 6 * 60 + 40 + ((i * 7) % 60) });
      freeFrom.set(r.number, DEMO_DATE);
    });

  // In-house guests on every occupied room; about one in four leaves today.
  rooms
    .filter((r) => r.occupancy === "OCCUPIED")
    .forEach((r, i) => {
      const name = newName();
      r.guest = name;
      const back = 1 + (i % 4);
      const ahead = i % 4 === 1 ? 0 : 1 + ((i * 3) % 5);
      const returning = i % 5 === 0;
      add({ guestName: name, roomType: r.type, guests: 1 + (i % 3), arrivalDate: addDays(DEMO_DATE, -back), nights: back + ahead, expectedCheckIn: "15:00", status: "checked_in", roomId: r.number, vip: r.type === "Suite" && i % 2 === 0, source: sources[(i + 2) % sources.length]!, payment: i % 4 === 2 ? "Company" : "Card", idNumber: `P${String(7340000 + i * 4111).slice(0, 7)}`, keys: 2, checkedInAt: -(back * 24 * 60) + 15 * 60, notes: i % 6 === 3 ? NOTES[i % NOTES.length] : undefined, ...(returning ? { stays: 2 + (i % 3), prefs: PREFS[i % PREFS.length] } : {}) });
      freeFrom.set(r.number, addDays(DEMO_DATE, ahead));
    });

  // Today's arrivals that already have a room on the board (including the two guests waiting in the lobby).
  rooms
    .filter((r) => r.arrival)
    .forEach((r, i) => {
      const waiting = !!r.queue;
      const returning = !!r.vip || i % 3 === 0;
      const nights = 1 + (i % 4);
      add({ guestName: r.arrival!.guest, roomType: r.type, guests: 1 + (i % 3), arrivalDate: DEMO_DATE, nights, expectedCheckIn: waiting ? (i % 2 ? "10:30" : "10:45") : r.arrival!.eta, status: "expected", roomId: r.number, vip: !!r.vip, source: i % 3 === 0 ? "Email" : i % 3 === 1 ? "Phone" : "Website", payment: "Card", notes: r.note?.replace(/^VIP · /, ""), ...(returning ? { stays: 2 + (i % 4), prefs: PREFS[i % PREFS.length] } : {}) });
      freeFrom.set(r.number, addDays(DEMO_DATE, nights));
    });

  // Late today and yesterday's no-show candidate: these need a follow-up call. No room yet.
  add({ guestName: "Mr. Karim Haddad", phone: phone(31), roomType: "Standard", guests: 2, arrivalDate: DEMO_DATE, nights: 2, expectedCheckIn: "09:30", status: "expected", roomId: null, vip: false, source: "Phone", notes: "Flying in from Amman", payment: "Card" });
  add({ guestName: "Ms. Aisha Rahman", phone: phone(32), roomType: "Deluxe", guests: 1, arrivalDate: DEMO_DATE, nights: 3, expectedCheckIn: "10:00", status: "expected", roomId: null, vip: false, source: "Phone", payment: "Card" });
  add({ guestName: "Mr. Daniel Weber", phone: phone(33), roomType: "Suite", guests: 2, arrivalDate: addDays(DEMO_DATE, -1), nights: 4, expectedCheckIn: "18:00", status: "expected", roomId: null, vip: true, source: "Email", notes: "Anniversary · flowers in room", stays: 3, prefs: ["Flowers in the room", "Room at 21°C"], payment: "Card" });
  // Upcoming without a room yet: they sit in the "No room yet" lane until someone places them.
  add({ guestName: "Mrs. Huda Al Marri", phone: phone(34), roomType: "Suite", guests: 3, arrivalDate: addDays(DEMO_DATE, 1), nights: 2, expectedCheckIn: "15:00", status: "expected", roomId: null, vip: true, source: "Phone", stays: 5, prefs: ["Prayer mat and Qibla card", "Arabic coffee and dates on arrival", "Connecting room for the children"], payment: "Card" });
  add({ guestName: "Mr. Arjun Mehta", phone: phone(35), roomType: "Standard", guests: 1, arrivalDate: addDays(DEMO_DATE, 2), nights: 1, expectedCheckIn: "14:00", status: "expected", roomId: null, vip: false, source: "Website", payment: "Card" });
  add({ guestName: "Ms. Elena Rossi", phone: phone(36), roomType: "Deluxe", guests: 2, arrivalDate: addDays(DEMO_DATE, 4), nights: 5, expectedCheckIn: "16:30", status: "expected", roomId: null, vip: false, source: "Email", payment: "Card" });
  add({ guestName: "Mr. Faisal Al Nuaimi", phone: phone(37), roomType: "Standard", guests: 2, arrivalDate: addDays(DEMO_DATE, 9), nights: 3, expectedCheckIn: "13:00", status: "expected", roomId: null, vip: false, source: "Walk-in", payment: "Cash" });

  // Future bookings already placed on rooms, about two thirds full over the next three weeks.
  // Vacant rooms with no arrival stay free tonight, so the desk can sell them to walk-ins.
  const horizon = addDays(DEMO_DATE, 24);
  // Each room gets a booking pace: busy rooms run back to back, quiet ones keep long gaps the desk can sell.
  for (const r of rooms) {
    const pace = rand();
    const gap = () => (pace < 0.4 ? Math.floor(rand() * 1.6) : pace < 0.75 ? 1 + Math.floor(rand() * 4) : 4 + Math.floor(rand() * 7));
    let day = freeFrom.get(r.number) ?? DEMO_DATE;
    if (r.block) day = addDays(DEMO_DATE, 2);
    if (day === DEMO_DATE) day = addDays(DEMO_DATE, 1 + Math.floor(rand() * 2));
    day = addDays(day, pace < 0.75 ? Math.floor(rand() * 2.2) : 2 + Math.floor(rand() * 4));
    while (day < horizon) {
      const nights = 1 + Math.floor(rand() * (r.type === "Suite" ? 4 : 5));
      add({ guestName: newName(), roomType: r.type, guests: 1 + Math.floor(rand() * 3), arrivalDate: day, nights, expectedCheckIn: `${14 + Math.floor(rand() * 6)}:${rand() < 0.5 ? "00" : "30"}`, status: "expected", roomId: r.number, vip: r.type === "Suite" && rand() < 0.3, source: sources[Math.floor(rand() * 4)]!, payment: rand() < 0.85 ? "Card" : "Company", notes: rand() < 0.15 ? NOTES[Math.floor(rand() * NOTES.length)] : undefined });
      day = addDays(day, nights + gap());
    }
  }
  return list;
}

function seedRequests(rooms: Room[]): GuestRequest[] {
  // The delivered bathrobe below is already on its room's bill (in-room food is included, so it never is).
  const occ = rooms.filter((r) => r.occupancy === "OCCUPIED" && !r.block);
  const dinner = occ[19 % Math.max(1, occ.length)];
  // Two of the guest-page requests land on the demo attendant's own rooms, so her phone shows them.
  const hers = occ.filter((r) => r.attendant === personaStaff.Attendant).map((r) => r.number);
  const qrRoom = (i: number, fallback: number) => hers[i] ?? pick(fallback);
  if (dinner)
    dinner.extras = [
      { requestId: "GR-099", label: "Bathrobe", qty: 1, amount: 120, at: DEMO_START - 84 },
    ];
  const occupied = rooms.filter((r) => r.occupancy === "OCCUPIED" && !r.block);
  const pick = (i: number) => occupied[i % Math.max(1, occupied.length)]?.number ?? "214";
  // Requests go to the room's own attendant (no supervisor since 2026-11-29).
  const sup = (room: string) => rooms.find((r) => r.number === room)?.attendant ?? "ak";
  return [
    { id: "GR-105", room: pick(10), type: "clean_now", note: "Sent from the in-room QR page", requestedAt: DEMO_START - 6, requestedBy: GUEST_QR_ID, status: "acknowledged", assignedTo: sup(pick(10)), acknowledgedAt: DEMO_START - 4, source: "guest" },
    { id: "GR-104", room: pick(1), type: "towels", note: "Two extra bath towels", requestedAt: DEMO_START - 12, requestedBy: "te", status: "pending", assignedTo: sup(pick(1)) },
    { id: "GR-103", room: pick(4), type: "late_checkout", note: "Guest leaves at 14:00, clean after", requestedAt: DEMO_START - 35, requestedBy: "dm", status: "acknowledged", assignedTo: sup(pick(4)), acknowledgedAt: DEMO_START - 30 },
    { id: "GR-102", room: pick(7), type: "amenities", note: "Baby cot and extra pillows", requestedAt: DEMO_START - 70, requestedBy: "te", status: "completed", assignedTo: sup(pick(7)), acknowledgedAt: DEMO_START - 66, completedAt: DEMO_START - 48 },
    // From the in-room QR page, item by item (same catalogue as the guest page). One of every kind the page offers,
    // so the demo shows each on the dashboard: housekeeping, repair, front desk and an emergency (no in-room dining since 2026-12-01).
    { id: "GR-096", room: pick(22), type: "emergency", note: "Emergency button on the room page", requestedAt: DEMO_START - 3, requestedBy: GUEST_QR_ID, status: "acknowledged", assignedTo: null, acknowledgedAt: DEMO_START - 2, urgent: true, source: "guest" },
    { id: "GR-095", room: pick(13), type: "repair", category: "repairs", items: [{ itemId: "ac", qty: 1 }], note: "Too warm, fan is noisy", requestedAt: DEMO_START - 8, requestedBy: GUEST_QR_ID, status: "pending", assignedTo: sup(pick(13)), source: "guest" },
    { id: "GR-094", room: pick(16), type: "front_desk", category: "front_office", items: [{ itemId: "taxi", qty: 1 }], note: "To the airport at 15:30", requestedAt: DEMO_START - 4, requestedBy: GUEST_QR_ID, status: "pending", assignedTo: null, source: "guest" },
    { id: "GR-101", room: qrRoom(0, 13), type: "towels", category: "housekeeping", items: [{ itemId: "towels", qty: 2 }, { itemId: "water", qty: 2 }], note: "", requestedAt: DEMO_START - 22, requestedBy: GUEST_QR_ID, status: "pending", assignedTo: sup(qrRoom(0, 13)), source: "guest" },
    { id: "GR-100", room: qrRoom(1, 16), type: "amenities", category: "housekeeping", items: [{ itemId: "pillow", qty: 2 }], note: "", requestedAt: DEMO_START - 12, requestedBy: GUEST_QR_ID, status: "acknowledged", assignedTo: sup(qrRoom(1, 16)), acknowledgedAt: DEMO_START - 6, source: "guest" },
    { id: "GR-099", room: pick(19), type: "amenities", category: "housekeeping", items: [{ itemId: "bathrobe", qty: 1 }], note: "", requestedAt: DEMO_START - 95, requestedBy: GUEST_QR_ID, status: "completed", assignedTo: sup(pick(19)), acknowledgedAt: DEMO_START - 91, completedAt: DEMO_START - 84, source: "guest" },
    { id: "GR-098", room: pick(7), type: "towels", category: "housekeeping", items: [{ itemId: "towels", qty: 2 }, { itemId: "water", qty: 2 }], note: "", requestedAt: DEMO_START - 130, requestedBy: GUEST_QR_ID, status: "completed", assignedTo: sup(pick(7)), acknowledgedAt: DEMO_START - 127, completedAt: DEMO_START - 121, source: "guest" },
    { id: "GR-097", room: pick(4), type: "amenities", category: "housekeeping", items: [{ itemId: "toiletries", qty: 2 }, { itemId: "slippers", qty: 2 }], note: "", requestedAt: DEMO_START - 160, requestedBy: GUEST_QR_ID, status: "completed", assignedTo: sup(pick(4)), acknowledgedAt: DEMO_START - 155, completedAt: DEMO_START - 138, source: "guest" },
  ];
}
