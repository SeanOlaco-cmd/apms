import { useMemo, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import api from "../../api/axios";
import useApi, { apiError } from "../../lib/useApi";
import { useAcademic } from "../../context/AcademicContext";
import { SECTIONS, VERDICTS, labelOf, programName } from "../../lib/academic";
import { formatDate } from "../../lib/format";
import ClassMonitoringAnalytics from "../../components/ClassMonitoringAnalytics";
import {
  Button, Card, Empty, Field, Loading, LockedPeriod, Notice, NumberInput, PageHeader, PagerNav, Pills, Req, SearchBox,
  SectionTitle, SelectInput, TextArea, TextInput, usePager,
} from "../../components/ui";

// Local date as YYYY-MM-DD (not UTC, so mornings in Manila don't show yesterday).
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const blank = () => ({
  monitored_on: localToday(), school_id: "", program_id: "", instructor_name: "", subject_code: "",
  section: "", verdict: "", minutes_early: "", remarks: "",
});

const badgeOf = (v) => VERDICTS.find((x) => x.value === v)?.badge ?? "b-neutral";

// VPAA: log whether an instructor held, cancelled or cut short a class.
export default function VPAAClassMonitoring() {
  const { schools, schoolPrograms, activePeriod, inYear, inPrevious } = useAcademic();
  const { data, loading, reload } = useApi("/class-monitoring-logs");
  const faculty = useApi("/employees");
  const [form, setForm] = useState(blank());
  const [editId, setEditId] = useState(null);
  const [originalName, setOriginalName] = useState("");
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setSchool = (value) => setForm((f) => ({ ...f, school_id: value, program_id: "", instructor_name: "" }));
  const setProgram = (value) => setForm((f) => ({ ...f, program_id: value, instructor_name: "" }));
  const programs = form.school_id ? schoolPrograms(Number(form.school_id)) : [];

  // Instructors to pick from: faculty the VPAA approved for the chosen school and program.
  const instructors = useMemo(() => {
    if (!form.school_id || !form.program_id) return [];
    const names = faculty.data
      .filter((e) => e.status === "approved" && String(e.school_id) === form.school_id && String(e.program_id) === form.program_id)
      .map((e) => e.employee_name.trim());
    if (form.instructor_name && !names.some((x) => x.toLowerCase() === form.instructor_name.toLowerCase())) names.push(form.instructor_name);
    return [...new Set(names)].sort((a, b) => a.localeCompare(b));
  }, [faculty.data, form.school_id, form.program_id, form.instructor_name]);
  const early = form.verdict === "early_dismissal";

  const canSave = !busy && form.school_id && form.program_id && form.instructor_name.trim() && form.subject_code.trim()
    && form.section && form.verdict && form.monitored_on && (!early || Number(form.minutes_early) > 0);

  const reset = () => { setForm(blank()); setEditId(null); setOriginalName(""); setError(""); };

  const save = async () => {
    setBusy(true); setError(""); setSuccess("");
    const payload = {
      monitored_on: form.monitored_on, school_id: Number(form.school_id), program_id: Number(form.program_id),
      instructor_name: form.instructor_name.trim(), subject_code: form.subject_code.trim().toUpperCase(),
      section: form.section, verdict: form.verdict, remarks: form.remarks.trim() || null,
      minutes_early: early ? Number(form.minutes_early) : null,
    };
    try {
      if (editId) {
        // An older entry may have a typed-in name that is not in the faculty list.
        // Leave the name out unless it was changed, so the rest can still be edited.
        const body = { ...payload };
        if (body.instructor_name === originalName) delete body.instructor_name;
        await api.put(`/class-monitoring-logs/${editId}`, body);
        setSuccess("Class monitoring entry updated.");
      } else {
        await api.post("/class-monitoring-logs", { ...payload, academic_period_id: activePeriod?.id });
        setSuccess("Class monitoring entry saved.");
      }
      reset();
      reload();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const edit = (r) => {
    setEditId(r.id); setOriginalName(r.instructor_name); setSuccess(""); setError("");
    setForm({
      monitored_on: (r.monitored_on ?? "").slice(0, 10), school_id: String(r.school_id), program_id: String(r.program_id),
      instructor_name: r.instructor_name, subject_code: r.subject_code, section: r.section, verdict: r.verdict,
      minutes_early: r.minutes_early ? String(r.minutes_early) : "", remarks: r.remarks ?? "",
    });
    window.scrollTo?.(0, 0);
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete the entry for ${r.instructor_name} (${r.subject_code})?`)) return;
    try {
      await api.delete(`/class-monitoring-logs/${r.id}`);
      reload();
    } catch (err) {
      setError(apiError(err));
    }
  };

  const inScope = useMemo(() => data.filter(inYear), [data, inYear]);
  const previous = data.filter(inPrevious);

  const needle = query.trim().toLowerCase();
  const rows = inScope
    .filter((r) => verdictFilter === "all" || r.verdict === verdictFilter)
    .filter((r) => !needle || r.instructor_name.toLowerCase().includes(needle) || r.subject_code.toLowerCase().includes(needle))
    .sort((a, b) => String(b.monitored_on).localeCompare(String(a.monitored_on)) || b.id - a.id);
  const pager = usePager(rows, 5, `${verdictFilter}|${needle}`);

  const verdictPills = [{ value: "all", label: "All" }, ...VERDICTS.map((v) => ({ value: v.value, label: v.label }))];

  return (
    <>
      <PageHeader crumb="Class Monitoring" title="Class Monitoring"
        subtitle="Record whether instructors held their classes for the full scheduled time." />

      <Card>
        <h2 className="ap-card-title mb-1">{editId ? "Edit Monitoring Entry" : "New Monitoring Entry"}</h2>
        <p className="ap-hint mb-4" style={{ marginTop: 0 }}>Fields marked <Req /> are required.</p>
        {success && <div className="mb-4"><Notice kind="success">{success}</Notice></div>}
        {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

        <div className="ap-form-grid">
          <LockedPeriod period={activePeriod} />
          <Field label="Date monitored" required>
            <input type="date" className="ap-input" max={localToday()} value={form.monitored_on}
              onChange={(e) => set("monitored_on")(e.target.value)} />
          </Field>
          <Field label="School" required>
            <SelectInput value={form.school_id} onChange={setSchool} placeholder="Select school…"
              options={schools.map((s) => ({ value: String(s.id), label: `${s.code} · ${s.name}` }))} />
          </Field>
          <Field label="Program" required>
            <SelectInput value={form.program_id} onChange={setProgram} disabled={!form.school_id}
              placeholder={form.school_id ? "Select program…" : "Select a school first"}
              options={programs.map((p) => ({ value: String(p.id), label: programName(p) }))} />
          </Field>
          <Field label="Instructor name" className="span-2" required>
            <SelectInput value={form.instructor_name} onChange={set("instructor_name")} options={instructors}
              disabled={!form.program_id || instructors.length === 0}
              placeholder={!form.program_id ? "Select a program first" : faculty.loading ? "Loading faculty…"
                : instructors.length === 0 ? "No approved faculty for this program yet" : "Select instructor…"} />
          </Field>
          <Field label="Subject code" required>
            <TextInput value={form.subject_code} onChange={(e) => set("subject_code")(e.target.value)} placeholder="e.g. IT 101" />
          </Field>
          <Field label="Section" required>
            <SelectInput value={form.section} onChange={set("section")} options={SECTIONS} placeholder="Select section…" />
          </Field>
          <Field label="Verdict" className={early ? "" : "span-2"} required>
            <SelectInput value={form.verdict} onChange={set("verdict")} options={VERDICTS} placeholder="Select verdict…" />
          </Field>
          {early && (
            <Field label="Minutes dismissed early" required hint="Early dismissal is penalizable — every minute of the allotted time must be used.">
              <NumberInput value={form.minutes_early} onChange={set("minutes_early")} />
            </Field>
          )}
          <Field label="Remarks (optional)" className="span-2">
            <TextArea value={form.remarks} onChange={(e) => set("remarks")(e.target.value)} placeholder="Add any additional details…" />
          </Field>
        </div>
        <div className="ap-form-actions">
          <Button icon={Save} onClick={save} disabled={!canSave}>{busy ? "Saving…" : editId ? "Update Entry" : "Save Entry"}</Button>
          <Button variant="ghost" icon={RefreshCw} onClick={reset}>Reset Form</Button>
        </div>
      </Card>

      <ClassMonitoringAnalytics logs={inScope} previousLogs={previous} schools={schools} />

      <div className="ap-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search instructor or subject…" />
        <Pills label="Verdict" options={verdictPills} value={verdictFilter} onChange={setVerdictFilter} />
      </div>

      <Card>
        <SectionTitle title="Monitoring entries" subtitle="Newest first." right={<PagerNav pager={pager} label="monitoring entries" />} />
        {loading ? <Loading /> : rows.length === 0 ? <Empty>No monitoring entries match these filters.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>{["Date", "Instructor", "School", "Program", "Subject", "Section", "Verdict", "Remarks", ""].map((h, i) => <th key={i} className="py-3 px-4">{h}</th>)}</tr>
              </thead>
              <tbody>
                {pager.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4">{formatDate(r.monitored_on)}</td>
                    <td className="py-3 px-4 strong">{r.instructor_name}</td>
                    <td className="py-3 px-4">{r.school?.code ?? "—"}</td>
                    <td className="py-3 px-4">{r.program ? programName(r.program) : "—"}</td>
                    <td className="py-3 px-4">{r.subject_code}</td>
                    <td className="py-3 px-4">{r.section}</td>
                    <td className="py-3 px-4">
                      <span className={`ap-badge ${badgeOf(r.verdict)}`}>{labelOf(VERDICTS, r.verdict)}</span>
                      {r.verdict === "early_dismissal" && r.minutes_early ? <p className="ap-hint">{r.minutes_early} min early</p> : null}
                    </td>
                    <td className="py-3 px-4">{r.remarks || "—"}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        <Button small variant="ghost" onClick={() => edit(r)}>Edit</Button>
                        <Button small variant="reject" onClick={() => remove(r)}>Delete</Button>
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