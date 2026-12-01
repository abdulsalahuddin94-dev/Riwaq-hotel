import { useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Monitor,
  Pencil,
  Search,
  Smartphone,
  UserCheck,
  UserPlus,
  UserX,
  Camera,
  Trash2,
} from "./msym";
import { toast } from "sonner";
import { SearchField, SelectField, TextField } from "./fields";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  roleLabel,
  type Role,
  type Shift,
  signsInOnPhone,
  type Staff,
} from "@/lib/demo-data";
import { actorFor, hms, useHms } from "@/lib/hms-store";
import { cn } from "@/lib/utils";
import { EmptyState } from "./demo-states";
import { DesktopShell } from "./desktop-shell";
import { StaffAvatar } from "./illustrations";
import { Card } from "@/components/ui/card";

/**
 * Maintenance isn't in the staff app yet, so the Engineer role is not offered here (owner, 2026-11-18).
 * There is no supervisor role: rooms are inspected by the AI photo check (owner, 2026-11-29).
 */
const ROLE_ORDER: Role[] = ["ATTENDANT", "FRONT_DESK", "MANAGER"];
/** Simple starting PIN for the staff app. Staff replace it with their own at their first sign-in. */
const START_PIN = "0000";

type RoleFilter = "all" | Role;
type SecretInfo = {
  name: string;
  role: Role;
  secret: string;
  email?: string | undefined;
  isNew: boolean;
};
type OnCreated = (name: string, role: Role, secret: string, email: string | undefined) => void;

export function UsersPage() {
  return (
    <DesktopShell title="Users" eyebrow="Create accounts for the staff app and this dashboard">
      <UsersContent />
    </DesktopShell>
  );
}

function UsersContent() {
  const s = useHms();
  const actor = actorFor(s, "desktop");
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [query, setQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Staff | "new" | null>(null);
  const [pinFor, setPinFor] = useState<SecretInfo | null>(null);

  const q = query.trim().toLowerCase();
  const list = s.staff
    .filter((p) => ROLE_ORDER.includes(p.role))
    .filter((p) => (showInactive ? true : p.active !== false))
    .filter((p) => filter === "all" || p.role === filter)
    .filter((p) => !q || p.name.toLowerCase().includes(q))
    .sort(
      (a, b) =>
        ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name),
    );
  const activeCount = (role?: Role) =>
    s.staff.filter(
      (p) => p.active !== false && ROLE_ORDER.includes(p.role) && (!role || p.role === role),
    ).length;
  const inactive = s.staff.filter((p) => p.active === false && ROLE_ORDER.includes(p.role)).length;

  const resetPin = (p: Staff) => {
    const pin = hms.resetPin(p.id, actor, START_PIN);
    setPinFor({ name: p.name, role: p.role, secret: pin, isNew: false });
  };
  const toggleActive = (p: Staff) => {
    const next = p.active === false;
    const released = hms.setStaffActive(p.id, next, actor);
    toast.success(
      next
        ? `${p.name} can sign in again`
        : `${p.name} deactivated${released ? ` · ${released} rooms back to Unassigned` : ""}`,
      { duration: 3500 },
    );
  };

  return (
    <>
      <Card asChild><section className="content-panel">
        <div className="section-heading">
          <div>
            <h2>Team members</h2>
            <p>
              <strong>{activeCount()}</strong> active · new people appear on the staff app sign-in
              straight away.
            </p>
          </div>
          <div className="toolbar-actions">
            <SearchField className="users-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name" aria-label="Search by name" />
            <Button variant="hmsPrimary" size="hmsMd" onClick={() => setEditing("new")}>
              <UserPlus aria-hidden="true" /> Create user
            </Button>
          </div>
        </div>
        <div className="users-filters">
          <div className="segmented segmented-inline" role="radiogroup" aria-label="Filter by job">
            {(["all", ...ROLE_ORDER] as RoleFilter[]).map((k) => (
              <button
                type="button"
                role="radio"
                aria-checked={filter === k}
                key={k}
                className={cn(filter === k && "segmented-on")}
                onClick={() => setFilter(k)}
              >
                {k === "all" ? "All" : roleLabel[k]}{" "}
                <span className="fd-tab-count">{k === "all" ? activeCount() : activeCount(k)}</span>
              </button>
            ))}
          </div>
          {inactive ? (
            <label className="users-inactive-toggle">
              <Switch checked={showInactive} onCheckedChange={setShowInactive} />
              Show deactivated ({inactive})
            </label>
          ) : null}
        </div>
        {list.length === 0 ? (
          <EmptyState
            title="No one matches"
            action="Clear search"
            onAction={() => {
              setQuery("");
              setFilter("all");
            }}
          />
        ) : (
          <ul className="users-grid">
            {list.map((p) => {
              const off = p.active === false;
              const phone = signsInOnPhone(p.role);
              return (
                <li key={p.id}>
                  <Card variant="inset" className={cn("user-card", off && "user-card-off")}>
                    <div className="user-card-head">
                      <StaffAvatar staff={p} className="user-card-avatar" />
                      <span className="users-name">
                        <b>{p.name}</b>
                        <small>{roleLabel[p.role]}</small>
                      </span>
                    </div>
                    <ul className="user-card-facts">
                      <li>
                        {phone ? <Smartphone aria-hidden="true" /> : <Monitor aria-hidden="true" />}
                        {phone ? "Staff app" : "Dashboard"} · {p.shift ?? "Morning"} shift
                      </li>
                      {(p.email ?? p.phone) ? (
                        <li dir="ltr" className="user-card-contact">{p.email ?? p.phone}</li>
                      ) : null}
                    </ul>
                    <div className="user-card-foot">
                      <span className={cn("users-status", off ? "users-status-off" : p.pinTemp ? "users-status-wait" : "users-status-on")}>
                        {off ? <UserX aria-hidden="true" /> : p.pinTemp ? <KeyRound aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                        {off ? "Deactivated" : p.pinTemp ? "Chooses PIN at first sign-in" : "Active"}
                      </span>
                      <span className="users-actions">
                        <Button variant="hmsGhost" size="hmsIcon" aria-label={`Edit ${p.name}`} title="Edit" onClick={() => setEditing(p)}>
                          <Pencil aria-hidden="true" />
                        </Button>
                        {phone && !off ? (
                          <Button variant="hmsGhost" size="hmsIcon" aria-label={`Reset PIN for ${p.name}`} title="Reset PIN" onClick={() => resetPin(p)}>
                            <KeyRound aria-hidden="true" />
                          </Button>
                        ) : null}
                        <Button
                          variant="hmsGhost"
                          size="hmsIcon"
                          aria-label={off ? `Reactivate ${p.name}` : `Deactivate ${p.name}`}
                          title={off ? "Reactivate" : "Deactivate"}
                          disabled={p.id === actor}
                          onClick={() => toggleActive(p)}
                        >
                          {off ? <UserCheck aria-hidden="true" /> : <UserX aria-hidden="true" />}
                        </Button>
                      </span>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section></Card>
      <UserDialog
        user={editing}
        onClose={() => setEditing(null)}
        onCreated={(name, role, secret, email) =>
          setPinFor({ name, role, secret, email, isNew: true })
        }
      />
      <PinDialog info={pinFor} onClose={() => setPinFor(null)} />
    </>
  );
}

/* ───────────── Create / edit ───────────── */

function UserDialog({
  user,
  onClose,
  onCreated,
}: {
  user: Staff | "new" | null;
  onClose: () => void;
  onCreated: OnCreated;
}) {
  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        {user ? (
          <UserForm
            key={user === "new" ? "new" : user.id}
            user={user === "new" ? null : user}
            onClose={onClose}
            onCreated={onCreated}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function UserForm({
  user,
  onClose,
  onCreated,
}: {
  user: Staff | null;
  onClose: () => void;
  onCreated: OnCreated;
}) {
  const s = useHms();
  const actor = actorFor(s, "desktop");
  const [name, setName] = useState(user?.name ?? "");
  const [role, setRole] = useState<Role>(user?.role ?? "ATTENDANT");
  const [shift, setShift] = useState<Shift>(user?.shift ?? "Morning");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [photo, setPhoto] = useState<string | undefined>(user?.photo);
  const [startPin, setStartPin] = useState(START_PIN);
  const onPhone = signsInOnPhone(role);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");
    if (clean.split(" ").length < 2) return setError("Enter first and last name.");
    if (!user && onPhone && !/^\d{4}$/.test(startPin)) return setError("The starting PIN is 4 digits, e.g. 0000 or 1234.");
    if (!onPhone && !/^\S+@\S+\.\S+$/.test(email.trim()))
      return setError("Enter a work email; they use it to sign in to the dashboard.");
    const dup = s.staff.find(
      (p) => p.id !== user?.id && p.name.toLowerCase() === clean.toLowerCase(),
    );
    if (dup) return setError(`${dup.name} already exists.`);
    const fields = {
      name: clean,
      role,
      shift,
      phone: phone.trim() || undefined,
      email: onPhone ? undefined : email.trim().toLowerCase(),
      floors: undefined,
      photo,
    };
    if (user) {
      hms.updateStaff(user.id, fields, actor);
      toast.success(`${clean} updated`, { duration: 2500 });
      onClose();
    } else {
      const { secret } = hms.addStaff(fields, actor, startPin);
      onClose();
      onCreated(clean, role, secret, fields.email);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{user ? `Edit ${user.name}` : "Create user"}</DialogTitle>
        <DialogDescription>
          {user
            ? "Changes show on the staff app and this dashboard right away."
            : "Housekeepers sign in on the staff app with a simple starting PIN and choose their own at their first sign-in. Front office and managers sign in here with their email."}
        </DialogDescription>
      </DialogHeader>
      <form className="form-grid form-grid-2" onSubmit={submit} noValidate>
        <AvatarPicker
          photo={photo}
          preview={{
            id: user?.id ?? "new",
            role,
            initials:
              name
                .trim()
                .split(/\s+/)
                .map((w) => w[0] ?? "")
                .join("")
                .slice(0, 2)
                .toUpperCase() || "?",
          }}
          onChange={setPhoto}
          onPhone={onPhone}
        />
        <label className="span-2">
          Full name
          <TextField
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="e.g. Ligaya Santos"
            autoComplete="off"
          />
        </label>
        <label>
          Job
          <SelectField
            value={role}
            onChange={(v) => {
              setRole(v as Role);
              setError(null);
            }}
            options={ROLE_ORDER.map((r) => ({ value: r, label: roleLabel[r] }))}
          />
        </label>
        {onPhone ? (
          <label>
            Mobile number <span className="label-optional">optional</span>
            <TextField
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+974 5555 0000"
              inputMode="tel"
              dir="ltr"
            />
          </label>
        ) : (
          <label>
            Work email
            <TextField
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              placeholder="name@marsadhahab.example"
              dir="ltr"
              autoComplete="off"
            />
          </label>
        )}
        {onPhone && !user ? (
          <label className="span-2">
            Starting PIN
            <TextField
              value={startPin}
              onChange={(e) => {
                setStartPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                setError(null);
              }}
              inputMode="numeric"
              maxLength={4}
              dir="ltr"
              className="users-start-pin"
              aria-describedby="start-pin-hint"
            />
            <small id="start-pin-hint" className="field-hint">4 digits, e.g. 0000 or 1234. They choose their own PIN the first time they sign in.</small>
          </label>
        ) : null}
        <fieldset className="span-2 users-fieldset">
          <legend>Shift</legend>
          <div className="segmented segmented-inline" role="radiogroup" aria-label="Shift">
            {(["Morning", "Evening"] as Shift[]).map((k) => (
              <button
                type="button"
                role="radio"
                aria-checked={shift === k}
                key={k}
                className={cn(shift === k && "segmented-on")}
                onClick={() => setShift(k)}
              >
                {k}
              </button>
            ))}
          </div>
        </fieldset>
        {error ? (
          <p className="form-error span-2" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter className="span-2">
          <Button type="button" variant="hmsGhost" size="hmsMd" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="hmsPrimary" size="hmsMd">
            {user ? (
              "Save changes"
            ) : (
              <>
                <UserPlus aria-hidden="true" /> Create user
              </>
            )}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/* ───────────── One-time PIN ───────────── */

function PinDialog({ info, onClose }: { info: SecretInfo | null; onClose: () => void }) {
  const phone = info ? signsInOnPhone(info.role) : true;
  return (
    <Dialog open={!!info} onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-platform="desktop" className="hms-dialog">
        {info ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {info.isNew ? `${info.name} is ready to sign in` : `PIN reset for ${info.name}`}
              </DialogTitle>
              <DialogDescription>
                {phone
                  ? "Tell them this starting PIN. The first time they sign in on the staff app, they choose their own 4-digit PIN."
                  : "Give them this temporary password in person. They change it the first time they sign in. It is shown only once."}
              </DialogDescription>
            </DialogHeader>
            {phone ? (
              <div className="pin-reveal" aria-label={`PIN ${info.secret.split("").join(" ")}`}>
                {info.secret.split("").map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
            ) : (
              <div className="pin-reveal pin-reveal-text">
                <span>{info.secret}</span>
              </div>
            )}
            <p className="pin-howto">
              {phone ? <Smartphone aria-hidden="true" /> : <Monitor aria-hidden="true" />}
              {phone ? (
                <>
                  <span>On the staff app: <b>{roleLabel[info.role]}</b> → their photo → this PIN → their own new PIN.</span>
                </>
              ) : (
                <>
                  On the dashboard sign-in with <b dir="ltr">{info.email}</b>.
                </>
              )}
            </p>
            <DialogFooter>
              <Button variant="hmsPrimary" size="hmsMd" onClick={onClose}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Photo ───────────── */

/** Crops the picked image to a centred square and shrinks it to 160px, so it stays small in local storage. */
function toAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 160;
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("no canvas"));
      ctx.drawImage(
        img,
        (img.width - side) / 2,
        (img.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size,
      );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("not an image"));
    };
    img.src = url;
  });
}

function AvatarPicker({
  photo,
  preview,
  onChange,
  onPhone,
}: {
  photo: string | undefined;
  preview: { id: string; role: Role; initials: string };
  onChange: (photo: string | undefined) => void;
  onPhone: boolean;
}) {
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose a photo (JPG or PNG)", { duration: 2500 });
      return;
    }
    try {
      onChange(await toAvatar(file));
    } catch {
      toast.error("That photo couldn't be read. Try another one.", { duration: 2500 });
    }
  };
  return (
    <div className="span-2 avatar-picker">
      <StaffAvatar staff={{ ...preview, photo }} className="avatar-picker-img" />
      <div className="avatar-picker-text">
        <strong>Photo</strong>
        <span>
          {onPhone
            ? "Shown on the staff app sign-in, so they can find their face."
            : "Shown next to their name on the dashboard."}
        </span>
        <div className="avatar-picker-actions">
          <label className="avatar-upload">
            <Camera aria-hidden="true" /> {photo ? "Change photo" : "Upload or take photo"}
            <input
              type="file"
              accept="image/*"
              capture="user"
              onChange={pick}
              className="sr-only"
            />
          </label>
          {photo ? (
            <Button
              type="button"
              variant="hmsGhost"
              size="hmsSm"
              onClick={() => onChange(undefined)}
            >
              <Trash2 aria-hidden="true" /> Remove
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
