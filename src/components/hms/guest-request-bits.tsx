import { type GuestRequest, guestRequestLabel } from "@/lib/demo-data";
import { itemImage, itemsText } from "@/lib/guest-services";
import { cn } from "@/lib/utils";

/** What a request is, for staff: the items and how many when it came from the QR page, else its type. */
export function requestTitle(q: GuestRequest) {
  return q.items?.length ? itemsText(q.items) : guestRequestLabel[q.type];
}

/** Small product pictures of a request's items (same renders as the guest page). */
export function ItemThumbs({ q, size = "sm" }: { q: GuestRequest; size?: "sm" | "md" }) {
  if (!q.items?.length) return null;
  return (
    <span className={cn("item-thumbs", size === "md" && "item-thumbs-md")} aria-hidden="true">
      {q.items.slice(0, 3).map((l) => {
        const src = itemImage(l.itemId);
        return src ? <img key={l.itemId} src={src} alt="" /> : null;
      })}
    </span>
  );
}
