import { Footprints, PackageCheck, Utensils, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type GuestRequest, guestRequestLabel, personaStaff } from "@/lib/demo-data";
import { itemById, itemImage, itemsText, lateBy } from "@/lib/guest-services";
import { demoNow, hms, useHms } from "@/lib/hms-store";
import { useMobileT } from "@/lib/mobile-i18n";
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

/**
 * The attendant's phone: what guests asked for from the in-room QR page on her rooms.
 * Item and how many only, never prices. Food: she collects it from the kitchen. Repairs: she calls maintenance.
 */
export function MobileGuestRequests() {
  const s = useHms();
  const { t } = useMobileT();
  const me = personaStaff.Attendant;
  const now = demoNow(s);
  const mine = s.requests
    .filter((q) => q.assignedTo === me && q.items?.length && (q.status === "pending" || q.status === "acknowledged"))
    .sort((a, b) => a.requestedAt - b.requestedAt);
  if (!mine.length) return null;
  return (
    <section className="m-guest-requests" aria-label={t("Guest requests", "طلبات الضيوف")}>
      <h2>
        {t("Guest requests", "طلبات الضيوف")} <b>{mine.length}</b>
      </h2>
      {mine.map((q) => {
        const late = lateBy(q, now) > 0;
        const pending = q.status === "pending";
        return (
          <Card key={q.id} className={cn("m-guest-request", late && "m-guest-request-late")}>
            <div className="m-guest-request-head">
              <strong>{t(`Room ${q.room}`, `غرفة ${q.room}`)}</strong>
              <span>{t(`${now - q.requestedAt} min ago`, `منذ ${now - q.requestedAt} د`)}</span>
              <em className={cn(late ? "is-late" : pending ? "is-new" : "is-way")}>
                {late ? t("Late", "متأخر") : pending ? t("New", "جديد") : t("On the way", "في الطريق")}
              </em>
            </div>
            <ul>
              {q.items!.map((l) => {
                const item = itemById(l.itemId);
                if (!item) return null;
                const src = itemImage(item.id);
                return (
                  <li key={l.itemId}>
                    {src ? <img src={src} alt="" /> : <span className="m-guest-item-blank" />}
                    <span>{item.name}</span>
                    {item.max > 1 ? <b>× {l.qty}</b> : null}
                  </li>
                );
              })}
            </ul>
            {q.note ? <p className="m-guest-note">“{q.note}”</p> : null}
            {q.category === "dining" || q.category === "repairs" ? (
              <p className="m-guest-hint">
                {q.category === "dining" ? <Utensils aria-hidden="true" /> : <Wrench aria-hidden="true" />}
                {q.category === "dining" ? t("Pick up from the kitchen", "استلمه من المطبخ") : t("Call maintenance", "اتصل بالصيانة")}
              </p>
            ) : null}
            <Button
              variant="hmsPrimary"
              size="hmsMd"
              className="m-guest-cta"
              onClick={() => hms.setRequestStatus(q.id, pending ? "acknowledged" : "completed", me)}
            >
              {pending ? <Footprints aria-hidden="true" /> : <PackageCheck aria-hidden="true" />}
              {pending ? t("On my way", "في الطريق") : t("Delivered", "تم التسليم")}
            </Button>
          </Card>
        );
      })}
    </section>
  );
}
