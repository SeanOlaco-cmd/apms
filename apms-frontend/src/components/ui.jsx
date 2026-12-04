import { useState } from "react";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Info, Search, X } from "lucide-react";
import { useAcademic } from "../context/AcademicContext";
import { statusMeta, labelOf, RETENTION_TYPES } from "../lib/academic";

/* ---------- page chrome ---------- */

const SEM_ORDER = { "1st": 1, "2nd": 2, Summer: 3 };
const semText = (s) => (s === "Summer" ? "Summer" : `${s} Semester`);

// "AY 2027–2028 · 1st Semester". Each school year can be viewed whole or one semester at a time.
export function AcademicYearSelect() {
  const { years, periods, pick, setPick } = useAcademic();
  return (
    <label className="ap-ay" title="Academic year and semester">
      <CalendarDays size={16} />
      <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Academic year and semester">
        {years.length === 0 && <option value="">AY —</option>}
        {years.map((y) => {
          const ay = `AY ${y.replace("-", "–")}`;
          const sems = periods.filter((p) => p.school_year === y)
            .sort((a, b) => (SEM_ORDER[a.semester] ?? 9) - (SEM_ORDER[b.semester] ?? 9));
          return (
            <optgroup key={y} label={ay}>
              <option value={`y:${y}`}>{ay} · Whole year</option>
              {sems.map((p) => (
                <option key={p.id} value={`p:${p.id}`}>{ay} · {semText(p.semester)}{p.is_active ? " (current)" : ""}</option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </label>
  );
}

export function PageHeader({ crumb, eyebrow, title, subtitle, right, showYear = true, onBack }) {
  return (
    <div className="ap-topline">
      <div className="min-w-0">
        {eyebrow && <p className="ap-eyebrow">{eyebrow}</p>}
        {crumb && (
          <button type="button" onClick={onBack} className="ap-crumb" disabled={!onBack}>
            <ArrowLeft size={14} /> {crumb}
          </button>
        )}
        <h1 className="ap-title">{title}</h1>
        {subtitle && <p className="ap-subtitle">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        {right}
        {showYear && <AcademicYearSelect />}
      </div>
    </div>
  );
}

export const Card = ({ className = "", children, ...rest }) => (
  <section className={`ap-card ${className}`} {...rest}>{children}</section>
);

export function SectionTitle({ icon: Icon, tone = "green", title, subtitle, right }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
      <div className="flex items-center gap-3 min-w-0">
        {Icon && <span className={`ap-tile-icon tone-${tone}`}><Icon size={20} /></span>}
        <div className="min-w-0">
          <h2 className="ap-card-title">{title}</h2>
          {subtitle && <p className="ap-card-sub">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

// `delta` compares this number with the previous period: { now, before, invert, label }.
// invert = true when going up is bad (dropouts, cancelled classes).
export function Tile({ icon: Icon, tone = "lavender", label, value, note, noteClass = "", small = false, delta }) {
  return (
    <div className={`ap-tile ${small ? "ap-tile-sm" : ""}`}>
      <div className="ap-tile-head">
        {Icon && <span className={`ap-tile-icon tone-${tone}`}><Icon size={small ? 16 : 20} /></span>}
        <span className="ap-tile-label">{label}</span>
      </div>
      <p className="ap-tile-value">{value}</p>
      {delta && <Delta {...delta} />}
      {note && <p className={`ap-tile-note ${noteClass}`}>{note}</p>}
    </div>
  );
}

// "▲ 12.5% vs 2026–2027 · 2nd" — green when things got better, red when worse.
export function Delta({ now, before, invert = false, label = "previous", suffix = "" }) {
  if (before === null || before === undefined) return <p className="ap-delta is-none">No earlier data to compare</p>;
  const a = Number(now ?? 0);
  const b = Number(before ?? 0);
  if (a === b) return <p className="ap-delta is-flat">● No change vs {label}</p>;
  const up = a > b;
  const good = invert ? !up : up;
  const change = b === 0 ? null : Math.abs(((a - b) / b) * 100);
  const amount = suffix ? `${Math.abs(a - b).toLocaleString("en-US", { maximumFractionDigits: 1 })}${suffix}`
    : change === null ? `${Math.abs(a - b).toLocaleString("en-US")}` : `${change.toFixed(change < 10 ? 1 : 0)}%`;
  return (
    <p className={`ap-delta ${good ? "is-good" : "is-bad"}`} title={`Before: ${b.toLocaleString("en-US")}${suffix}`}>
      {up ? "▲" : "▼"} {amount} vs {label}
    </p>
  );
}

export const TileGrid = ({ min = "11rem", children }) => (
  <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}, 1fr))` }}>
    {children}
  </div>
);

/* ---------- filters ---------- */

export function Pills({ options, value, onChange, label }) {
  return (
    <div className="ap-pills" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" className="ap-pill"
          aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search…" }) {
  return (
    <div className="ap-search">
      <Search size={16} />
      <input className="ap-input" value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

/* ---------- form fields ---------- */

// The red * after a label: this field must be filled in.
export const Req = () => <span className="ap-req" aria-hidden="true">*</span>;

export function Field({ label, hint, className = "", children, htmlFor, required = false }) {
  return (
    <div className={className}>
      {label && <label className="ap-label" htmlFor={htmlFor}>{label}{required && <Req />}</label>}
      {children}
      {hint && <p className="ap-hint">{hint}</p>}
    </div>
  );
}

export const TextInput = (props) => <input type="text" className="ap-input" {...props} />;

const blockKeys = (e) => { if (["-", "+", "e", "E"].includes(e.key)) e.preventDefault(); };
export const NumberInput = ({ value, onChange, ...rest }) => (
  <input type="number" min="0" className="ap-input" value={value} onKeyDown={blockKeys}
    onChange={(e) => onChange(e.target.value === "" ? "" : String(Math.max(0, Number(e.target.value))))}
    placeholder="0" {...rest} />
);

export function SelectInput({ value, onChange, options, placeholder = "Select…", ...rest }) {
  const list = options.map((o) => (typeof o === "object" ? o : { value: o, label: String(o) }));
  return (
    <select className={`ap-select ${value === "" || value == null ? "is-empty" : ""}`}
      value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">{placeholder}</option>
      {list.map((o) => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export const TextArea = (props) => <textarea className="ap-textarea" rows={3} {...props} />;

export function LockedPeriod({ period }) {
  const text = period
    ? `${period.school_year.replace("-", "–")} · ${period.semester === "Summer" ? "Summer" : `${period.semester} Semester`}`
    : "Loading current period…";
  return (
    <Field label="Academic Period" className="span-2">
      <div className="ap-locked">
        <p className="ap-locked-main"><CalendarDays size={16} /> {text}</p>
        <p className="ap-hint">Set automatically to the current academic period — cannot be changed here.</p>
      </div>
    </Field>
  );
}

/* ---------- paging ---------- */

// Shows `size` rows at a time. The page goes back to 1 whenever `resetKey`
// changes (for example a new search or filter).
export function usePager(rows, size = 5, resetKey = "") {
  const [state, setState] = useState({ key: resetKey, page: 0 });
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(state.key === resetKey ? state.page : 0, pages - 1);
  const go = (n) => setState({ key: resetKey, page: Math.max(0, Math.min(n, pages - 1)) });
  return {
    page, pages, size, total: rows.length,
    rows: rows.slice(page * size, page * size + size),
    from: rows.length ? page * size + 1 : 0,
    to: Math.min(rows.length, page * size + size),
    next: () => go(page + 1),
    prev: () => go(page - 1),
  };
}

// "6–10 of 12  ‹ Previous  Page 2 of 3  Next ›" — put it at the top right of a card.
export function PagerNav({ pager, label = "records" }) {
  if (pager.pages <= 1) return null;
  return (
    <div className="ap-pager" role="navigation" aria-label={`Pages of ${label}`}>
      <span className="ap-pager-count">{pager.from}–{pager.to} of {pager.total}</span>
      <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" onClick={pager.prev} disabled={pager.page === 0}>
        <ChevronLeft size={14} /> Previous
      </button>
      <span className="ap-pager-page">Page {pager.page + 1} of {pager.pages}</span>
      <button type="button" className="ap-btn ap-btn-primary ap-btn-sm" onClick={pager.next} disabled={pager.page >= pager.pages - 1}>
        Next <ChevronRight size={14} />
      </button>
    </div>
  );
}

/* ---------- buttons, badges, notices ---------- */

export function Button({ variant = "primary", small = false, icon: Icon, children, className = "", ...rest }) {
  return (
    <button type="button" className={`ap-btn ap-btn-${variant} ${small ? "ap-btn-sm" : ""} ${className}`} {...rest}>
      {Icon && <Icon size={small ? 14 : 17} />} {children}
    </button>
  );
}

export function StatusBadge({ status, viewer, flow }) {
  const [text, cls] = statusMeta(status, { viewer, flow });
  return <span className={`ap-badge ${cls}`}>{text}</span>;
}

export function TypeBadge({ type }) {
  return <span className={`ap-badge b-${type}`}>{labelOf(RETENTION_TYPES, type)}</span>;
}

export function Notice({ kind = "info", children }) {
  if (!children) return null;
  return (
    <div className={`ap-notice ap-notice-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Info size={16} className="shrink-0" /> <span>{children}</span>
    </div>
  );
}

export const Empty = ({ children }) => <p className="ap-empty">{children}</p>;
export const Loading = () => <p className="ap-empty">Loading…</p>;

/* ---------- dialogs ---------- */

export function RejectDialog({ title = "Reason for returning", value, onChange, onConfirm, onCancel, error, busy }) {
  return (
    <div className="ap-modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="ap-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="ap-card-title">{title}<Req /></h3>
          <button type="button" onClick={onCancel} aria-label="Close" className="text-[var(--muted)]"><X size={18} /></button>
        </div>
        {error && <div className="mb-3"><Notice kind="error">{error}</Notice></div>}
        <TextArea value={value} onChange={(e) => onChange(e.target.value)} placeholder="Tell the submitter what needs to be fixed…" autoFocus />
        <div className="flex gap-2 mt-4">
          <Button onClick={onConfirm} disabled={busy || !value.trim()}>Confirm Return</Button>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}
