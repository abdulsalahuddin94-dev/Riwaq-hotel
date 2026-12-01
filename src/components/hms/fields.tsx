import { useState, type ComponentProps, type ReactNode } from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Minus, Plus, Search } from "./msym";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Riwaq form fields: the ONLY controls desktop screens use for text, numbers, dates, times,
 * choices and lists. They wrap the shadcn/Radix primitives in `src/components/ui` and share the
 * `.ds-*` styles in styles.css, so every field looks and behaves the same on every screen and the
 * set can be lifted into the component library later. Never use a native <select>, date, time or
 * number input on a desktop screen; add a field here instead (see docs/design-system.md §Form fields).
 */

/* ---------- dates ---------- */

export const isoToDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};
export const dateToIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const fmtShort = (iso: string, withYear = false) => {
  const d = isoToDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ""}`;
};
export const fmtWeekday = (iso: string, withYear = false) => `${WEEKDAYS[isoToDate(iso).getDay()]} ${fmtShort(iso, withYear)}`;

/**
 * The design-system month grid (shadcn Calendar / react-day-picker) with Material Symbols
 * chevrons, weeks from Sunday and Thu/Fri marked as weekend-rate nights.
 */
export function CalendarGrid({ className, modifiers, modifiersClassNames, ...props }: ComponentProps<typeof Calendar>) {
  return (
    <Calendar
      weekStartsOn={0}
      fixedWeeks
      {...props}
      className={cn("ds-cal", className)}
      modifiers={{ weekend: { dayOfWeek: [4, 5] }, ...modifiers }}
      modifiersClassNames={{ weekend: "ds-weekend", ...modifiersClassNames }}
      components={{
        Chevron: ({ orientation, className: c }) =>
          orientation === "left" ? (
            <ChevronLeft aria-hidden="true" className={c} />
          ) : orientation === "right" ? (
            <ChevronRight aria-hidden="true" className={c} />
          ) : (
            <ChevronDown aria-hidden="true" className={c} />
          ),
        ...props.components,
      }}
    />
  );
}

/** One date. `stay` shades a range (e.g. the nights of a booking) so the guest's dates stay in view. */
export function DateField({
  value,
  onChange,
  min,
  max,
  disabled,
  stay,
  today,
  "aria-label": ariaLabel,
  id,
}: {
  value: string;
  onChange: (iso: string) => void;
  min?: string | undefined;
  max?: string | undefined;
  disabled?: boolean | undefined;
  stay?: { from: string; to: string } | undefined;
  today?: string | undefined;
  "aria-label"?: string | undefined;
  id?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => isoToDate(value));
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setMonth(isoToDate(value));
      }}
    >
      <PopoverTrigger asChild disabled={disabled ?? false}>
        <button type="button" id={id} className="ds-control ds-trigger" aria-label={ariaLabel ? `${ariaLabel}: ${fmtWeekday(value, true)}` : undefined}>
          <CalendarDays aria-hidden="true" className="ds-lead" />
          <span className="ds-value">{fmtWeekday(value, true)}</span>
          <ChevronDown aria-hidden="true" className="ds-caret" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="ds-pop" data-platform="desktop">
        <CalendarGrid
          mode="single"
          month={month}
          onMonthChange={setMonth}
          selected={isoToDate(value)}
          onSelect={(d) => {
            if (!d) return;
            onChange(dateToIso(d));
            setOpen(false);
          }}
          {...(today ? { today: isoToDate(today) } : {})}
          disabled={[...(min ? [{ before: isoToDate(min) }] : []), ...(max ? [{ after: isoToDate(max) }] : [])]}
          modifiers={stay ? { stay: { from: isoToDate(stay.from), to: isoToDate(stay.to) } } : {}}
          modifiersClassNames={{ stay: "ds-stay" }}
        />
      </PopoverContent>
    </Popover>
  );
}

/* ---------- lists ---------- */

export type FieldOption = { value: string; label: ReactNode; hint?: ReactNode | undefined; disabled?: boolean | undefined; group?: string | undefined };

function groupOptions(options: FieldOption[]) {
  const out: [string | undefined, FieldOption[]][] = [];
  for (const o of options) {
    const last = out[out.length - 1];
    if (last && last[0] === o.group) last[1].push(o);
    else out.push([o.group, [o]]);
  }
  return out;
}
const renderOption = (o: FieldOption) => (
  <SelectItem key={o.value} value={o.value} disabled={o.disabled ?? false} className="ds-option">
    <span className="ds-option-label">{o.label}</span>
    {o.hint ? <span className="ds-option-hint">{o.hint}</span> : null}
  </SelectItem>
);

/** A list choice (Radix Select). Values are strings; Radix forbids "" so use a word like "all". */
export function SelectField({
  value,
  onChange,
  options,
  placeholder,
  disabled,
  className,
  lead,
  "aria-label": ariaLabel,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  options: FieldOption[];
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
  lead?: ReactNode | undefined;
  "aria-label"?: string | undefined;
  id?: string | undefined;
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled ?? false}>
      <SelectTrigger id={id} aria-label={ariaLabel} className={cn("ds-control ds-trigger ds-select", className)}>
        {lead}
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="ds-menu" data-platform="desktop" position="popper" sideOffset={6}>
        {groupOptions(options).map(([group, items], gi) =>
          group ? (
            <SelectGroup key={group + gi}>
              <SelectLabel className="ds-group">{group}</SelectLabel>
              {items.map(renderOption)}
            </SelectGroup>
          ) : (
            items.map(renderOption)
          ),
        )}
      </SelectContent>
    </Select>
  );
}

const fmt12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h! + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h! < 12 ? "AM" : "PM"}`;
};

/** A time of day in steps (default 30 minutes), shown as 3:00 PM. */
export function TimeField({
  value,
  onChange,
  step = 30,
  from = 0,
  to = 24 * 60 - step,
  "aria-label": ariaLabel,
  id,
}: {
  value: string;
  onChange: (hhmm: string) => void;
  step?: number | undefined;
  from?: number | undefined;
  to?: number | undefined;
  "aria-label"?: string | undefined;
  id?: string | undefined;
}) {
  const options: FieldOption[] = [];
  for (let t = from; t <= to; t += step) {
    const v = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
    options.push({ value: v, label: fmt12(v) });
  }
  if (value && !options.some((o) => o.value === value)) options.unshift({ value, label: fmt12(value) });
  return (
    <SelectField
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={onChange}
      options={options}
      placeholder="Pick a time"
      lead={<Clock aria-hidden="true" className="ds-lead" />}
    />
  );
}

/* ---------- text and numbers ---------- */

/** Single-line text (shadcn Input). */
export function TextField({ className, ...props }: ComponentProps<typeof Input>) {
  return <Input {...props} className={cn("ds-control ds-input", className)} />;
}

/** Search box: magnifier + Input, for filtering lists and grids. */
export function SearchField({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <label className={cn("ds-control ds-search", className)}>
      <Search aria-hidden="true" className="ds-lead" />
      <Input {...props} className="ds-bare" />
    </label>
  );
}

/** A whole number with − and + (guests, nights). Typing still works. */
export function NumberField({
  value,
  onChange,
  min = 1,
  max = 99,
  unit,
  "aria-label": ariaLabel,
  id,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number | undefined;
  max?: number | undefined;
  unit?: string | undefined;
  "aria-label"?: string | undefined;
  id?: string | undefined;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div className="ds-control ds-stepper" role="group" aria-label={ariaLabel}>
      <button type="button" aria-label="Fewer" disabled={value <= min} onClick={() => onChange(clamp(value - 1))}>
        <Minus aria-hidden="true" />
      </button>
      <input
        id={id}
        inputMode="numeric"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          if (n) onChange(clamp(n));
        }}
      />
      {unit ? <span className="ds-unit">{unit}</span> : null}
      <button type="button" aria-label="More" disabled={value >= max} onClick={() => onChange(clamp(value + 1))}>
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}

/* ---------- choice cards ---------- */

/** Pick one of a few options shown as cards (Radix RadioGroup), e.g. room types or who pays. */
export function ChoiceCards({
  value,
  onChange,
  options,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: (FieldOption & { off?: boolean | undefined })[];
  className?: string | undefined;
  "aria-label"?: string | undefined;
}) {
  return (
    <RadioGroupPrimitive.Root value={value} onValueChange={onChange} aria-label={ariaLabel} className={cn("ds-choices", className)}>
      {options.map((o) => (
        <RadioGroupPrimitive.Item key={o.value} value={o.value} disabled={o.disabled ?? false} className={cn("ds-choice", o.off && "ds-choice-off")}>
          <i className="ds-choice-dot" aria-hidden="true" />
          <span className="ds-choice-body">
            {o.label}
            {o.hint ? <small>{o.hint}</small> : null}
          </span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
