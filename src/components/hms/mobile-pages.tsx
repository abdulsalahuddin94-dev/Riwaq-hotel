import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Bell, ChevronLeft, ChevronRight, CircleUserRound, Clock3, Delete, Languages, LogOut, ShieldCheck, Wifi, Wrench, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { personaStaff, property, type Room } from "@/lib/demo-data";
import {
  activeMinutes,
  checklistProgress,
  demoNow,
  displayStatus,
  hms,
  lastInspection,
  roomCredits,
  staffById,
  useHms,
} from "@/lib/hms-store";
import { setLang, useMobileT } from "@/lib/mobile-i18n";
import { cn } from "@/lib/utils";
import { EmptyState } from "./demo-states";
import marsaLogo from "@/assets/marsa-dhahab-logo-on-dark.png";
import { HotelBadge, HotelMark, PoweredByRiwaq } from "./hotel-mark";
import { EmptyArt, Picto, RoleArt, RoomArt, RoomPhoto, StaffAvatar, categoryIcon, photos } from "./illustrations";
import { useMobileAlerts } from "./mobile-alerts";
import { MobileSheet, MobileShell, mobilePersonaHome, useMobilePersona } from "./mobile-shell";
import { RoomBadges, RoomCard, statusClass } from "./room-components";
import { StatusChip } from "./status";
import { MobileTaskContent, MobileTaskPhoto } from "./mobile-task-card";

/** Priority order for an attendant's list: queue → re-clean → VIP → in progress → to do → waiting → done. */
function priority(r: Room) {
  if (r.hk === "INSPECTED") return 90;
  if (r.hk === "CLEAN") return 80;
  if (r.dnd) return 70;
  if (r.queue) return 0;
  if (r.taskType === "RECLEAN") return 10;
  if (r.vip) return 20;
  if (r.hk === "IN_PROGRESS" || r.hk === "PAUSED") return 30;
  return r.taskType === "STAYOVER" ? 50 : 40;
}

/** English / العربية switch. One language on screen at a time. */
export function LangSwitch({ className }: { className?: string }) {
  const { lang } = useMobileT();
  return (
    <div className={cn("lang-switch", className)} dir="ltr" role="group" aria-label="Language / اللغة">
      <Button variant="hmsGhost" type="button" aria-label="English" aria-pressed={lang === "en"} className={cn("lang-option", lang === "en" && "on")} onClick={() => setLang("en")}>EN</Button>
      <Button variant="hmsGhost" type="button" aria-label="العربية" aria-pressed={lang === "ar"} className={cn("lang-option", lang === "ar" && "on")} onClick={() => setLang("ar")} lang="ar">ع</Button>
    </div>
  );
}

/* ───────────── Attendant: My Rooms ───────────── */

export function MobileRoomsPage() {
  const s = useHms();
  const { t } = useMobileT();
  const [filter, setFilter] = useState<"todo" | "done" | "issues">("todo");
  const me = personaStaff.Attendant;
  const mine = s.rooms.filter((r) => r.attendant === me).sort((a, b) => priority(a) - priority(b) || a.number.localeCompare(b.number));
  const done = mine.filter((r) => r.hk === "CLEAN" || r.hk === "INSPECTED");
  const issues = mine.filter((r) => r.dnd || r.block || r.taskType === "RECLEAN" || r.refused);
  const todo = mine.filter((r) => !done.includes(r) && !r.block);
  const list = filter === "todo" ? todo : filter === "done" ? done : issues;
  const pct = mine.length ? Math.round((done.length / mine.length) * 100) : 0;
  return (
    <MobileShell title={t("My Rooms", "غرفي")}>
      <div className="mobile-sync"><Wifi aria-hidden="true" /> {t("Saved on this device", "محفوظ على هذا الجهاز")} <span>{t(`${done.length} of ${mine.length} complete`, `${done.length} من ${mine.length} مكتملة`)}</span></div>
      <div className="m-day-card">
        <img src={photos.shiftSuite} alt="" width={1536} height={1024} className="m-day-art" />
        <div>
          <strong>{done.length} <small>{t(`of ${mine.length} rooms done`, `من ${mine.length} غرف انتهت`)}</small></strong>
          <div className="mobile-progress-summary"><div><span style={{ inlineSize: `${pct}%` }} /></div><b>{pct}%</b></div>
        </div>
      </div>
      <div className="m-chips" role="tablist">
        {([["todo", t("To do", "المطلوب"), todo.length], ["done", t("Done", "انتهت"), done.length], ["issues", t("Issues", "مشكلات"), issues.length]] as const).map(([k, label, n]) => (
          <button type="button" role="tab" aria-selected={filter === k} key={k} className={cn("m-chip", filter === k && "m-chip-on")} onClick={() => setFilter(k)}>
            {label} <b>{n}</b>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState art={<EmptyArt kind={filter === "issues" ? "rest" : filter === "todo" ? "done" : "search"} className="empty-art" />} title={filter === "todo" ? t("All your rooms are done", "خلصت كل غرفك") : filter === "done" ? t("Nothing finished yet", "لا شيء مكتمل بعد") : t("No issues on your rooms", "لا مشكلات في غرفك")} />
      ) : (
        <div className="mobile-room-list">{list.map((room) => <RoomCard room={room} s={s} key={room.number} />)}</div>
      )}
    </MobileShell>
  );
}

/* ───────────── Alerts ───────────── */

export function MobileAlertsPage() {
  const alerts = useMobileAlerts();
  const { t } = useMobileT();
  return (
    <MobileShell title={t("Alerts", "التنبيهات")}>
      {alerts.length === 0 ? (
        <EmptyState art={<EmptyArt kind="rest" className="empty-art" />} title={t("You're all caught up", "لا جديد الآن")} />
      ) : (
        <div className="mobile-alert-list">
          {alerts.map((alert) => (
            <div className="mobile-alert-wrap" key={alert.id}>
              <Link to={alert.link.to as never} params={alert.link.params as never} className={cn("mobile-alert", `alert-${alert.tone}`)}>
                {alert.tone === "error" ? <AlertTriangle aria-hidden="true" /> : alert.tone === "warning" ? <Zap aria-hidden="true" /> : <Bell aria-hidden="true" />}
                <div><h2>{alert.title}</h2><p>{alert.detail}</p></div>
                <ChevronRight aria-hidden="true" />
              </Link>
              {alert.action ? <Button variant="hmsPrimary" size="hmsSm" className="mobile-alert-action" onClick={alert.action.run}>{alert.action.label}</Button> : null}
            </div>
          ))}
        </div>
      )}
    </MobileShell>
  );
}

/* ───────────── Me ───────────── */

export function MobileMePage() {
  const s = useHms();
  const tr = useMobileT();
  const { t } = tr;
  const persona = useMobilePersona();
  const navigate = useNavigate();
  const id = personaStaff[persona];
  const person = s.staff.find((p) => p.id === id);
  let stats: [string, string][] = [];
  if (persona === "Attendant") {
    const mine = s.rooms.filter((r) => r.attendant === id);
    const done = mine.filter((r) => r.hk === "CLEAN" || r.hk === "INSPECTED");
    const ins = mine.flatMap((r) => r.inspections);
    const avg = ins.length ? Math.round(ins.reduce((a, i) => a + i.score, 0) / ins.length) : null;
    stats = [[`${done.length}/${mine.length}`, t("Rooms done", "غرف منتهية")], [mine.reduce((a, r) => a + roomCredits(r), 0).toFixed(1), t("Credits", "النقاط")], [avg === null ? "—" : `${avg}`, t("AI score", "درجة الفحص الذكي")]];
  } else {
    const mine = s.workOrders.filter((w) => w.assignee === id);
    stats = [[String(mine.filter((w) => ["RESOLVED", "VERIFIED"].includes(w.state)).length), t("Resolved", "تم حلها")], [String(mine.filter((w) => !["RESOLVED", "VERIFIED"].includes(w.state)).length), t("Open", "مفتوحة")], [String(mine.filter((w) => w.urgency === "P1").length), t("Urgent jobs", "مهام عاجلة")]];
  }
  return (
    <MobileShell title={t("Me", "حسابي")}>
      <div className="mobile-profile">
        {person ? <StaffAvatar staff={person} className="profile-art" /> : null}
        <h2>{tr.person(person?.name)}</h2>
        <p>{person ? tr.role(person.role) : ""} · {t("Morning shift · started 07:30", "الوردية الصباحية · بدأت 07:30")}</p>
      </div>
      <div className="mobile-stats">
        {stats.map(([v, l]) => <article key={l}><strong>{v}</strong><span>{l}</span></article>)}
      </div>
      <div className="mobile-settings-list">
        <button type="button" onClick={() => toast.info(t("All changes are saved on this device.", "كل التغييرات محفوظة على هذا الجهاز."), { duration: 2500 })}><Wifi aria-hidden="true" /> {t("Sync status", "حالة المزامنة")} <span>{t("On device", "على الجهاز")} · {tr.time(demoNow(s))}</span></button>
        <div className="mobile-settings-row"><Languages aria-hidden="true" /> {t("Language", "اللغة")} <LangSwitch /></div>
        <button type="button" onClick={() => { toast.success(t("Shift ended · see you tomorrow", "انتهت الوردية · نراك غدًا"), { duration: 2500 }); void navigate({ to: "/m/login" }); }}><LogOut aria-hidden="true" /> {t("End shift", "إنهاء الوردية")} <ChevronRight aria-hidden="true" /></button>
      </div>
      <PoweredByRiwaq />
    </MobileShell>
  );
}

/* ───────────── Engineer: jobs ───────────── */

export function MobileWorkOrdersPage() {
  const s = useHms();
  const tr = useMobileT();
  const { t } = tr;
  const me = personaStaff.Engineer;
  const [tab, setTab] = useState<"mine" | "open" | "done">("mine");
  const list = s.workOrders.filter((w) =>
    tab === "mine" ? w.assignee === me && !["RESOLVED", "VERIFIED"].includes(w.state) : tab === "open" ? !w.assignee && w.state === "OPEN" : ["RESOLVED", "VERIFIED"].includes(w.state),
  );
  return (
    <MobileShell title={t("My Jobs", "مهامي")}>
      <div className="m-day-card">
        <img src={photos.shiftSuite} alt="" className="m-day-art" />
        <div><strong>{list.length} <small>{tab === "done" ? t("Resolved", "تم حلها") : t("open work orders", "طلبات صيانة مفتوحة")}</small></strong><p className="mobile-summary-meta"><Wrench aria-hidden="true" /> {t("My Jobs", "مهامي")} · {list.filter((w) => w.urgency === "P1").length} {t("Urgent jobs", "مهام عاجلة")}</p></div>
      </div>
      <div className="m-chips">
        {([["mine", t("Assigned to me", "مُسندة لي")], ["open", t("Unassigned", "غير مُسندة")], ["done", t("Resolved", "تم حلها")]] as const).map(([k, l]) => (
          <Button variant="hmsGhost" type="button" key={k} aria-pressed={tab === k} className={cn("m-chip", tab === k && "m-chip-on")} onClick={() => setTab(k)}>{l}</Button>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState art={<EmptyArt kind="tools" className="empty-art" />} title={tab === "mine" ? t("No jobs assigned to you", "لا مهام مُسندة لك") : tab === "open" ? t("No unassigned jobs", "لا مهام غير مُسندة") : t("Nothing resolved yet", "لا شيء تم حله بعد")} />
      ) : (
        <div className="mobile-room-list">
          {list.map((order) => (
            <Link to="/m/work-orders/$woId" params={{ woId: order.id }} className="mobile-job-card mobile-task-card" key={order.id}>
              <MobileTaskPhoto type={s.rooms.find((r) => r.number === order.room)?.type} />
              <span className={cn("mobile-task-priority", order.urgency === "P1" && "priority-critical")}><AlertTriangle aria-hidden="true" /> {tr.urgency(order.urgency)}</span>
              <MobileTaskContent eyebrow={<>{tr.category(order.category)} · <bdi>{order.id}</bdi></>} title={<>{t("Room", "غرفة")} <bdi>{order.room}</bdi></>}>
                <p className="mobile-task-description">{tr.phrase(order.description)}</p>
                <span className="m-card-cta"><Wrench aria-hidden="true" /> {tr.woState(order.state)} <ChevronRight aria-hidden="true" /></span>
              </MobileTaskContent>
            </Link>
          ))}
        </div>
      )}
    </MobileShell>
  );
}

/* ───────────── Login ───────────── */

type ShiftRole = "ATTENDANT" | "ENGINEER";
const shiftRoles: { role: ShiftRole; label: string; labelAr: string; hint: string; hintAr: string }[] = [
  { role: "ATTENDANT", label: "Housekeeping", labelAr: "تنظيف الغرف", hint: "Clean and prepare rooms", hintAr: "تنظيف الغرف وتجهيزها" },
];

function greeting(min: number) {
  const h = Math.floor(min / 60);
  return h < 12 ? { en: "Good morning", ar: "صباح الخير" } : h < 17 ? { en: "Good afternoon", ar: "مساء الخير" } : { en: "Good evening", ar: "مساء الخير" };
}

export function MobileLoginPage() {
  const s = useHms();
  const tr = useMobileT();
  const { t } = tr;
  const navigate = useNavigate();
  const [role, setRole] = useState<ShiftRole | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  // A new person signs in with the manager's starting PIN, then chooses their own (owner, 2026-12-01).
  const [stage, setStage] = useState<"enter" | "new" | "confirm">("enter");
  const [firstPin, setFirstPin] = useState("");
  const people = s.staff.filter((p) => p.active !== false && p.role === role);
  const person = s.staff.find((p) => p.id === who);
  const hello = greeting(demoNow(s));
  const roleInfo = shiftRoles.find((r) => r.role === role);
  const press = (d: string) => {
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4 && person) {
      if (stage === "new") {
        if (person.pin && next === person.pin) {
          toast.error(t("Pick a PIN that isn't the starting one", "اختر رقمًا غير الرقم المبدئي"), { duration: 3000 });
          setPin("");
          return;
        }
        setFirstPin(next);
        setStage("confirm");
        setPin("");
        return;
      }
      if (stage === "confirm") {
        if (next !== firstPin) {
          toast.error(t("The two PINs didn't match. Choose again.", "الرقمان غير متطابقين. اختر مرة أخرى."), { duration: 3000 });
          setStage("new");
          setPin("");
          return;
        }
        hms.setOwnPin(person.id, next);
      } else if (person.pin && next !== person.pin) {
        toast.error(t("Wrong PIN. Try again or ask your manager.", "الرقم السري غير صحيح. حاول مرة أخرى أو اسأل المدير."), { duration: 3000 });
        setPin("");
        return;
      } else if (person.pinTemp) {
        setStage("new");
        setPin("");
        return;
      }
      const persona = person.role === "ENGINEER" ? "Engineer" : "Attendant";
      hms.setPersona("mobile", persona);
      toast.success(t(`Welcome, ${tr.first(person.name)} · shift started`, `أهلًا ${tr.first(person.name)} · بدأت الوردية`), { duration: 3500 });
      void navigate({ to: mobilePersonaHome[persona] });
    }
  };
  const back = () => {
    setStage("enter");
    if (who) setWho(null);
    else setRole(null);
  };
  return (
    <MobileShell title={t("Shift sign-in", "تسجيل الدخول للوردية")} bare>
      <div className={cn("m-login", person && "m-login-pin")}>
        <div className="m-login-hero">
          <img src={photos.courtyardDawn} alt="" className="m-login-scene" />
          <HotelBadge className="m-login-brand" />
          {role ? (
            <button type="button" className="m-login-back" onClick={back} aria-label={t("Back", "رجوع")}><ChevronLeft aria-hidden="true" /></button>
          ) : (
            <LangSwitch className="m-login-lang" />
          )}
        </div>
        <div className="m-login-sheet">
          {!role ? (
            <>
              <p className="m-login-hello">{t(hello.en, hello.ar)}</p>
              <h2>{t("What is your job today?", "ما هي وظيفتك اليوم؟")}</h2>
              <div className="m-role-cards">
                {shiftRoles.map((r) => (
                  <button type="button" key={r.role} className={`m-role-card role-${r.role.toLowerCase()}`} onClick={() => setRole(r.role)}>
                    <RoleArt role={r.role} />
                    <span><b>{t(r.label, r.labelAr)}</b><small>{t(r.hint, r.hintAr)}</small></span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                ))}
              </div>
              <PoweredByRiwaq />
            </>
          ) : !person ? (
            <>
              <p className="m-login-hello">{roleInfo ? t(roleInfo.label, roleInfo.labelAr) : ""}</p>
              <h2>{t("Tap your photo", "اضغط على صورتك")}</h2>
              <div className="m-face-grid">
                {people.map((p) => (
                  <button type="button" key={p.id} onClick={() => { setWho(p.id); setPin(""); setStage("enter"); }}>
                    <StaffAvatar staff={p} />
                    <b>{tr.first(p.name)}</b>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="pin-pad">
              <div className="pin-person"><StaffAvatar staff={person} className="pin-avatar" /><div><h2>{tr.person(person.name)}</h2><p>{tr.role(person.role)}</p></div><ShieldCheck aria-hidden="true" /></div>
              <h3>{stage === "enter" ? t("Welcome back", "أهلًا بعودتك") : t("Choose your own PIN", "اختر رقمك السري")}</h3>
              <p>
                {stage === "enter"
                  ? person.pinTemp
                    ? t("Enter the starting PIN your manager gave you", "أدخل الرقم المبدئي الذي أعطاك إياه المدير")
                    : t("Enter your 4-digit PIN", "أدخل الرقم السري من 4 أرقام")
                  : stage === "new"
                    ? t("4 digits only you know", "4 أرقام تعرفها أنت فقط")
                    : t("Enter it again", "أدخله مرة أخرى")}
              </p>
              <div className="pin-dots" aria-live="polite" aria-label={t(`${pin.length} of 4 digits`, `${pin.length} من 4 أرقام`)}>{[0, 1, 2, 3].map((i) => <i key={i} className={cn(i < pin.length && "on")}>{i < pin.length ? "•" : ""}</i>)}</div>
              <div className="pin-keys" dir="ltr">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d, i) => <Button variant="hmsGhost" type="button" key={d} aria-label={d} onClick={() => press(d)}><span>{d}</span><small aria-hidden="true">{["", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"][i]}</small></Button>)}
                <Button variant="hmsGhost" type="button" onClick={() => { setWho(null); setStage("enter"); }} aria-label={t("Switch person", "تغيير الموظف")} title={t("Switch person", "تغيير الموظف")}><CircleUserRound aria-hidden="true" /></Button>
                <Button variant="hmsGhost" type="button" onClick={() => press("0")}>0</Button>
                <Button variant="hmsGhost" type="button" onClick={() => setPin((p) => p.slice(0, -1))} aria-label={t("Delete", "مسح")} title={t("Delete", "مسح")}><Delete aria-hidden="true" /></Button>
              </div>
              <p className="pin-demo-note">{t("Simulated shift sign-in", "تسجيل دخول تجريبي للوردية")}</p>
            </div>
          )}
        </div>
      </div>
    </MobileShell>
  );
}

export function DesktopLoginPage() {
  const navigate = useNavigate();
  const [remember, setRemember] = useState(true);
  return (
    <div className="login-screen" data-platform="desktop">
      <section className="login-visual" aria-hidden="true">
        <img src={photos.courtyardDusk} alt="" className="login-scene" />
      </section>
      <section className="login-side">
        <form
          className="login-panel"
          onSubmit={(e) => {
            e.preventDefault();
            toast.success("Signed in", { duration: 2500 });
            void navigate({ to: "/app/board" });
          }}
        >
          <div className="login-logo-card">
            <img src={marsaLogo} alt="" width={900} height={664} />
          </div>
          <h1>Nice to see you</h1>
          <p>Sign in to run today's house at {property.name}.</p>
          <label>Email<input type="email" placeholder="name@property.example" defaultValue="hessa@property.example" /></label>
          <label>Password<input type="password" placeholder="••••••••" defaultValue="riwaq1234" /></label>
          <label className="login-remember">
            <button type="button" role="switch" aria-checked={remember} className={cn("login-switch", remember && "on")} onClick={() => setRemember((v) => !v)}><i /></button>
            Remember me on this computer
          </label>
          <Button type="submit" variant="hmsPrimary" size="hmsLg" className="login-submit">Sign in</Button>
        </form>
        <footer className="login-foot">
          <span>© 2026 {property.name} Hotel</span>
          <PoweredByRiwaq />
        </footer>
      </section>
    </div>
  );
}
