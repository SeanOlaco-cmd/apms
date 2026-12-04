import { useState } from "react";
import { CalendarRange, RefreshCw, Save } from "lucide-react";
import api from "../../api/axios";
import useApi, { apiError } from "../../lib/useApi";
import { formatDate } from "../../lib/format";
import { Button, Card, Empty, Field, Loading, Notice, PageHeader, PagerNav, Req, SectionTitle, SelectInput, usePager } from "../../components/ui";

const SEMESTERS = [
  { value: "1st", label: "1st Semester" },
  { value: "2nd", label: "2nd Semester" },
  { value: "Summer", label: "Summer" },
];
const semesterLabel = (s) => SEMESTERS.find((x) => x.value === s)?.label ?? s;
const ORDER = { "1st": 1, "2nd": 2, Summer: 3 };

const emptyForm = { school_year: "", semester: "1st", start_date: "", end_date: "", is_active: false };

// School years to pick from: three years back to three years ahead.
function schoolYearOptions(current) {
  const start = new Date().getFullYear() - 3;
  const list = Array.from({ length: 7 }, (_, i) => `${start + i}-${start + i + 1}`);
  if (current && !list.includes(current)) list.unshift(current);
  return list.map((y) => ({ value: y, label: y.replace("-", "–") }));
}

// The academic calendar as bars on a date line: the active period is highlighted,
// the one before it outlined, so their dates can be compared.
function PeriodTimeline({ periods }) {
  const day = (d) => new Date(`${String(d).slice(0, 10)}T00:00:00`).getTime();
  const dated = periods.filter((p) => p.start_date && p.end_date)
    .sort((a, b) => day(a.start_date) - day(b.start_date)).slice(-8);
  if (dated.length === 0) return <Empty>No periods with dates yet.</Empty>;
  const activeIndex = dated.findIndex((p) => p.is_active);
  const min = day(dated[0].start_date);
  const max = Math.max(...dated.map((p) => day(p.end_date)));
  const W = 900; const left = 170; const right = 16; const rowH = 30; const top = 10;
  const x = (t) => left + ((t - min) / Math.max(1, max - min)) * (W - left - right);
  const H = top + dated.length * rowH + 30;
  const years = [];
  for (let y = new Date(min).getFullYear() + 1; y <= new Date(max).getFullYear(); y += 1) years.push(y);
  const short = (d) => new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <figure className="ap-chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="ap-chart-svg" role="img" aria-label="Academic calendar">
        <title>Academic calendar</title>
        {years.map((y) => {
          const t = new Date(`${y}-01-01T00:00:00`).getTime();
          return (
            <g key={y}>
              <line x1={x(t)} x2={x(t)} y1={top - 4} y2={H - 24} className="ap-chart-grid" />
              <text x={x(t)} y={H - 8} textAnchor="middle" className="ap-chart-axis">{y}</text>
            </g>
          );
        })}
        {dated.map((p, i) => {
          const active = i === activeIndex;
          const prev = activeIndex > 0 && i === activeIndex - 1;
          const y = top + i * rowH;
          const x1 = x(day(p.start_date)); const x2 = Math.max(x1 + 4, x(day(p.end_date)));
          return (
            <g key={p.id}>
              <text x={left - 10} y={y + 15} textAnchor="end" className={active ? "ap-chart-x is-on" : "ap-chart-x"}>
                {p.school_year.replace("-", "–")} · {p.semester === "Summer" ? "Summer" : `${p.semester} Sem`}
              </text>
              <rect x={x1} y={y + 3} width={x2 - x1} height={rowH - 10} rx="6"
                fill={active ? "var(--crimson)" : prev ? "transparent" : "var(--field-line)"}
                stroke={prev ? "var(--crimson)" : "none"} strokeDasharray={prev ? "4 3" : undefined} strokeWidth="1.5">
                <title>{`${short(p.start_date)} – ${short(p.end_date)}`}</title>
              </rect>
              {(active || prev) && (W - right - x2 > 80
                // Room on the right: label beside the bar; otherwise inside it.
                ? <text x={x2 + 8} y={y + 15} className={active ? "ap-chart-tag" : "ap-chart-tag is-muted"}>{active ? "Current" : "Previous"}</text>
                : <text x={x2 - 10} y={y + 15} textAnchor="end" className="ap-chart-tag"
                  style={active ? { fill: "#fff" } : undefined}>{active ? "Current" : "Previous"}</text>)}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export default function AdminAcademicPeriods() {
  const { data: periods, loading, error: loadError, reload } = useApi("/academic-periods");
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const reset = () => { setForm(emptyForm); setEditId(null); setError(""); };

  const datesOk = !!form.start_date && !!form.end_date && form.end_date > form.start_date;
  const canSave = !busy && !!form.school_year && !!form.semester && datesOk;

  const save = async () => {
    setBusy(true); setError(""); setSuccess("");
    const payload = { ...form, school_year: form.school_year.trim() };
    try {
      if (editId) {
        await api.put(`/academic-periods/${editId}`, payload);
        setSuccess("Period updated.");
      } else {
        await api.post("/academic-periods", payload);
        setSuccess("Period created.");
      }
      setForm(emptyForm); setEditId(null);
      reload();
    } catch (err) {
      setError(apiError(err, "Could not save the period."));
    } finally {
      setBusy(false);
    }
  };

  const edit = (p) => {
    setEditId(p.id); setError(""); setSuccess("");
    setForm({
      school_year: p.school_year, semester: p.semester,
      start_date: (p.start_date ?? "").slice(0, 10), end_date: (p.end_date ?? "").slice(0, 10),
      is_active: !!p.is_active,
    });
    window.scrollTo?.(0, 0);
  };

  const setActive = async (p) => {
    setError(""); setSuccess("");
    try {
      await api.put(`/academic-periods/${p.id}`, { is_active: true });
      setSuccess(`${p.school_year.replace("-", "–")} · ${semesterLabel(p.semester)} is now the active period.`);
      reload();
    } catch (err) {
      setError(apiError(err, "Could not activate the period."));
    }
  };

  const rows = [...periods].sort((a, b) =>
    b.school_year.localeCompare(a.school_year) || (ORDER[b.semester] ?? 0) - (ORDER[a.semester] ?? 0));
  const active = periods.find((p) => p.is_active);
  const pager = usePager(rows, 5);

  return (
    <>
      <PageHeader crumb="Academic Periods" title="Academic Periods" showYear={false}
        subtitle="Manage the school years and semesters everyone submits data against." />

      <Notice kind={active || loading ? "info" : "error"}>
        {active
          ? `Active period: ${active.school_year.replace("-", "–")} · ${semesterLabel(active.semester)}. New reports are filed under it.`
          : loading ? "Loading periods…" : "No period is active. Department Heads cannot submit reports until you set one."}
      </Notice>
      {loadError && <Notice kind="error">{loadError}</Notice>}

      <Card>
        <h2 className="ap-card-title mb-1">{editId ? "Edit Period" : "New Period"}</h2>
        <p className="ap-hint mb-4" style={{ marginTop: 0 }}>Fields marked <Req /> are required.</p>
        {success && <div className="mb-4"><Notice kind="success">{success}</Notice></div>}
        {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

        <div className="ap-form-grid">
          <Field label="School year" required>
            <SelectInput value={form.school_year} onChange={set("school_year")} options={schoolYearOptions(form.school_year)} placeholder="Select school year…" />
          </Field>
          <Field label="Semester" required>
            <SelectInput value={form.semester} onChange={set("semester")} options={SEMESTERS} placeholder="Select semester…" />
          </Field>
          <Field label="Start date" required>
            <input type="date" className="ap-input" required value={form.start_date} onChange={(e) => set("start_date")(e.target.value)} />
          </Field>
          <Field label="End date" required hint={form.start_date && form.end_date && !datesOk ? "The end date must be after the start date." : ""}>
            <input type="date" className="ap-input" required value={form.end_date} min={form.start_date || undefined}
              onChange={(e) => set("end_date")(e.target.value)} />
          </Field>
          <label className="span-2 flex items-center gap-2" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active")(e.target.checked)} />
            <span className="ap-label" style={{ margin: 0 }}>Set as the active period (only one can be active)</span>
          </label>
        </div>
        <div className="ap-form-actions">
          <Button icon={Save} onClick={save} disabled={!canSave}>{busy ? "Saving…" : editId ? "Update Period" : "Create Period"}</Button>
          <Button variant="ghost" icon={RefreshCw} onClick={reset}>{editId ? "Cancel Edit" : "Reset Form"}</Button>
        </div>
      </Card>

      <Card>
        <SectionTitle icon={CalendarRange} tone="blue" title="Academic Calendar"
          subtitle="Each period's dates. The active period is highlighted; the dashed bar is the period before it." />
        {loading ? <Loading /> : <PeriodTimeline periods={periods} />}
      </Card>

      <Card>
        <SectionTitle title="All Periods" right={<PagerNav pager={pager} label="periods" />} />
        {loading ? <Loading /> : rows.length === 0 ? <Empty>No academic periods yet.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>{["School year", "Semester", "Start", "End", "Status", "Action"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr>
              </thead>
              <tbody>
                {pager.rows.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 strong">{p.school_year.replace("-", "–")}</td>
                    <td className="py-3 px-4">{semesterLabel(p.semester)}</td>
                    <td className="py-3 px-4">{formatDate((p.start_date ?? "").slice(0, 10))}</td>
                    <td className="py-3 px-4">{formatDate((p.end_date ?? "").slice(0, 10))}</td>
                    <td className="py-3 px-4">
                      <span className={`ap-badge ${p.is_active ? "b-approved" : "b-neutral"}`}>{p.is_active ? "Active" : "Inactive"}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        <Button small variant="ghost" onClick={() => edit(p)}>Edit</Button>
                        {!p.is_active && <Button small onClick={() => setActive(p)}>Set Active</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}