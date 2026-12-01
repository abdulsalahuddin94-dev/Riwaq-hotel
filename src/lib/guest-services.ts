import type { GuestRequest, Room } from "./demo-data";

/**
 * In-room guest services: what a guest can ask for from the room QR page, how
 * each item is priced, who receives it and how fast it should arrive.
 * Same catalogue, prices, times and pictures as the guest page in the Marsa
 * staff app (EmG38/hotel-Marsa-zahab- `src/lib/guest-services.ts`); keep both in sync.
 *
 * Owner rules (2026-12-01): one place receives almost everything, the room's
 * housekeeper. She brings housekeeping items, fetches in-room food from the
 * kitchen and calls maintenance for repairs herself, so there is no kitchen or
 * maintenance screen. Front-office asks (late checkout, taxi, wake-up call) go
 * to Reception, SOS goes to the manager / security. The housekeeper sees the
 * item and how many, never money. Paid items reach the room bill when they are
 * delivered, and Reception sees them at check-out.
 */

export type ServiceDept = "housekeeping" | "front_office" | "security";
export type CategoryId = "housekeeping" | "dining" | "repairs" | "front_office";

/** How an item is charged. */
export type Pricing =
  | { kind: "included" }
  | { kind: "paid"; price: number }
  /** The first `free` of this item during the stay are included, then `price` each. */
  | { kind: "free_first"; free: number; price: number };

export interface ServiceItem {
  id: string;
  category: CategoryId;
  name: string;
  /** One short line under the name. */
  blurb: string;
  icon: string;
  pricing: Pricing;
  /** Most a guest can order at once (1 = a yes/no ask, no counter). */
  max: number;
}

export interface ServiceCategory {
  id: CategoryId;
  name: string;
  blurb: string;
  icon: string;
  dept: ServiceDept;
  /** Minutes before an open request counts as late and the manager is alerted. */
  slaMin: number;
}

export const CATEGORIES: ServiceCategory[] = [
  { id: "housekeeping", name: "Housekeeping", blurb: "Towels, pillows, water, toiletries", icon: "dry_cleaning", dept: "housekeeping", slaMin: 15 },
  { id: "dining", name: "In-room dining", blurb: "Eat in your room instead of the buffet", icon: "room_service", dept: "housekeeping", slaMin: 35 },
  { id: "repairs", name: "Something not working", blurb: "AC, TV, lights, water, safe", icon: "build", dept: "housekeeping", slaMin: 30 },
  { id: "front_office", name: "Front desk", blurb: "Late checkout, taxi, wake-up call", icon: "concierge", dept: "front_office", slaMin: 10 },
];

export const ITEMS: ServiceItem[] = [
  // Housekeeping
  { id: "towels", category: "housekeeping", name: "Bath towels", blurb: "Fresh, folded", icon: "dry_cleaning", pricing: { kind: "included" }, max: 6 },
  { id: "pillow", category: "housekeeping", name: "Extra pillow", blurb: "Soft or firm", icon: "bed", pricing: { kind: "included" }, max: 4 },
  { id: "blanket", category: "housekeeping", name: "Blanket", blurb: "Light cotton", icon: "airline_seat_flat", pricing: { kind: "included" }, max: 3 },
  { id: "water", category: "housekeeping", name: "Water bottle", blurb: "500 ml, still", icon: "water_bottle", pricing: { kind: "free_first", free: 4, price: 8 }, max: 8 },
  { id: "toiletries", category: "housekeeping", name: "Toiletry kit", blurb: "Dental, shaving, comb", icon: "sanitizer", pricing: { kind: "included" }, max: 4 },
  { id: "slippers", category: "housekeeping", name: "Slippers", blurb: "One pair", icon: "steps", pricing: { kind: "free_first", free: 2, price: 20 }, max: 4 },
  { id: "bathrobe", category: "housekeeping", name: "Bathrobe", blurb: "Waffle cotton", icon: "checkroom", pricing: { kind: "paid", price: 120 }, max: 2 },
  { id: "clean_now", category: "housekeeping", name: "Clean my room now", blurb: "We're out, come in", icon: "cleaning_services", pricing: { kind: "included" }, max: 1 },
  // In-room dining
  { id: "machboos", category: "dining", name: "Chicken machboos", blurb: "Spiced rice, roast chicken", icon: "rice_bowl", pricing: { kind: "paid", price: 85 }, max: 6 },
  { id: "club", category: "dining", name: "Club sandwich", blurb: "With fries", icon: "lunch_dining", pricing: { kind: "paid", price: 55 }, max: 6 },
  { id: "fruit", category: "dining", name: "Fruit platter", blurb: "Seasonal, cut fresh", icon: "nutrition", pricing: { kind: "paid", price: 45 }, max: 4 },
  { id: "coffee", category: "dining", name: "Arabic coffee & dates", blurb: "For two", icon: "coffee", pricing: { kind: "paid", price: 30 }, max: 4 },
  { id: "karak", category: "dining", name: "Karak tea", blurb: "Spiced milk tea", icon: "emoji_food_beverage", pricing: { kind: "paid", price: 15 }, max: 6 },
  { id: "juice", category: "dining", name: "Fresh orange juice", blurb: "Pressed to order", icon: "local_bar", pricing: { kind: "paid", price: 25 }, max: 6 },
  // Repairs (the housekeeper calls maintenance)
  { id: "ac", category: "repairs", name: "AC not cooling", blurb: "Too warm or noisy", icon: "mode_fan", pricing: { kind: "included" }, max: 1 },
  { id: "tv", category: "repairs", name: "TV or remote", blurb: "No picture, remote dead", icon: "tv", pricing: { kind: "included" }, max: 1 },
  { id: "light", category: "repairs", name: "Light not working", blurb: "Lamp or ceiling light", icon: "lightbulb", pricing: { kind: "included" }, max: 1 },
  { id: "leak", category: "repairs", name: "Water or leak", blurb: "Tap, shower, toilet", icon: "water_drop", pricing: { kind: "included" }, max: 1 },
  { id: "safe", category: "repairs", name: "Safe or door lock", blurb: "Won't open or close", icon: "lock", pricing: { kind: "included" }, max: 1 },
  // Front desk
  { id: "late_checkout", category: "front_office", name: "Late checkout", blurb: "Keep the room until 4 pm", icon: "schedule", pricing: { kind: "paid", price: 150 }, max: 1 },
  { id: "taxi", category: "front_office", name: "Taxi", blurb: "Fare paid to the driver", icon: "local_taxi", pricing: { kind: "included" }, max: 1 },
  { id: "wakeup", category: "front_office", name: "Wake-up call", blurb: "Tell us the time in a note", icon: "alarm", pricing: { kind: "included" }, max: 1 },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;


export interface RequestLine {
  itemId: string;
  qty: number;
}

/** One extra on the room bill, posted when the request is delivered. */
export interface ExtraLine {
  requestId: string;
  label: string;
  qty: number;
  amount: number;
  at: number;
}

export interface PricedLine {
  item: ServiceItem;
  qty: number;
  freeQty: number;
  paidQty: number;
  amount: number;
}

/** Prices a basket against what this room already received (for "first N free"). */
export function priceLines(lines: RequestLine[], earlier: GuestRequest[]): PricedLine[] {
  return lines.flatMap((l) => {
    const item = itemById(l.itemId);
    if (!item || l.qty <= 0) return [];
    const p = item.pricing;
    if (p.kind === "included") return [{ item, qty: l.qty, freeQty: l.qty, paidQty: 0, amount: 0 }];
    if (p.kind === "paid") return [{ item, qty: l.qty, freeQty: 0, paidQty: l.qty, amount: l.qty * p.price }];
    const used = earlier.reduce(
      (n, q) => n + (q.items ?? []).filter((x) => x.itemId === l.itemId).reduce((m, x) => m + x.qty, 0),
      0,
    );
    const freeQty = Math.min(l.qty, Math.max(0, p.free - used));
    const paidQty = l.qty - freeQty;
    return [{ item, qty: l.qty, freeQty, paidQty, amount: paidQty * p.price }];
  });
}

/** "2 × Bath towels, Club sandwich" — what staff see. No prices. */
export function itemsText(lines: RequestLine[] | undefined) {
  return (lines ?? [])
    .map((l) => {
      const item = itemById(l.itemId);
      return item ? (item.max === 1 ? item.name : `${l.qty} × ${item.name}`) : "";
    })
    .filter(Boolean)
    .join(", ");
}

/** Minutes a request may stay open before the manager is alerted. */
export function slaFor(q: Pick<GuestRequest, "category">) {
  return q.category ? categoryById(q.category).slaMin : 15;
}

/** Minutes past its time (0 while on time or done). */
export function lateBy(q: GuestRequest, now: number) {
  if (q.status === "completed" || q.status === "cancelled") return 0;
  return Math.max(0, now - q.requestedAt - slaFor(q));
}

/** Delivered: paid items go on the room bill, priced against the room's earlier requests. */
export function postExtras(room: Room, q: GuestRequest, all: GuestRequest[], now: number) {
  if (!q.items?.length) return 0;
  const earlier = all.filter((x) => x.room === q.room && x.id !== q.id && x.status === "completed" && (x.completedAt ?? 0) <= now);
  const lines = priceLines(q.items, earlier).filter((l) => l.amount > 0);
  if (!lines.length) return 0;
  const extras = room.extras ?? (room.extras = []);
  for (const l of lines) extras.push({ requestId: q.id, label: l.item.name, qty: l.paidQty, amount: l.amount, at: now });
  return lines.reduce((n, l) => n + l.amount, 0);
}

export const extrasTotal = (lines: ExtraLine[] | undefined) => (lines ?? []).reduce((n, l) => n + l.amount, 0);

/* Pictures: the same 22 Google Flow renders as the guest page (3D studio style on white). */
const files = import.meta.glob("../assets/guest/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const byId: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) byId[path.split("/").pop()!.replace(/\.webp$/, "")] = url;
export const itemImage = (id: string): string | undefined => byId[id];
