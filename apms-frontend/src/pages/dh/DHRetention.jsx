import { useState } from "react";
import { RefreshCw, Send } from "lucide-react";
import api from "../../api/axios";
import useApi, { apiError } from "../../lib/useApi";
import { useAcademic } from "../../context/AcademicContext";
import { RETENTION_REASONS, RETENTION_TYPES } from "../../lib/academic";
import { formatDate } from "../../lib/format";
import RetentionTiles, { countTypes } from "../../components/RetentionTiles";
import RetentionProfile from "../../components/RetentionProfile";
import {
  ADDRESS_AREAS, SCHOLAR_OPTIONS, STARTED_SEMESTERS, curriculumPercent, gwaOk, profileOf, profileText, startedYearOptions,
} from "../../lib/retention";
import {
  Button, Card, Empty, Field, Loading, Notice, NumberInput, PageHeader, PagerNav, Pills, Req, SearchBox, SelectInput,
  StatusBadge, TextArea, TextInput, TypeBadge, usePager,
} from "../../components/ui";

// "Sub panels" of the Retention page: dropped, shiftee and transferee records.
const GROUPS = [
  { value: "all", label: "All", types: null },
  { value: "dropped", label: "Dropped", types: ["dropped"] },
  { value: "shiftee", label: "Shiftee", types: ["shiftee_in", "shiftee_out"] },
  { value: "transferee", label: "Transferee", types: ["transferee_in", "transferee_out"] },
];
const blank = () => ({
  student_name: "", reason: "", record_date: "", student_no: "", type: "", notes: "",
  started_school_year: "", started_semester: "", address_area: "", age: "", units_taken: "", total_units: "", is_scholar: "", gwa: "",
});
const periodText = (p) => (p ? `${p.school_year.replace("-", "–")} · ${p.semester === "Summer" ? "Summer" : `${p.semester} Semester`}` : "—");
const todayStr = () => new Date().toISOString().slice(0, 10);

export default function DHRetention() {
  const { activePeriod } = useAcademic();
  const pid = activePeriod?.id;
  const recs = useApi(pid ? `/retention-records?academic_period_id=${pid}` : "", { enabled: !!pid });
  const reps = useApi("/retention-reports");
  const enr = useApi("/enrollment");

  const [form, setForm] = useState(blank());
  const [editId, setEditId] = useState(null);
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const records = recs.data;
  // Students can leave at any time, so a period can have several batches.
  const batches = reps.data.filter((r) => r.academic_period_id === pid).sort((a, b) => a.id - b.id);
  const returned = batches.find((r) => r.status === "rejected") ?? null;
  const drafts = records.filter((r) => !r.report);
  const enrolled = enr.data.find((r) => r.academic_period_id === pid)?.total_enrolled ?? 0;
  const counts = countTypes(records);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const percent = curriculumPercent(form.units_taken, form.total_units);
  const unitsOk = form.units_taken !== "" && Number(form.total_units) > 0 && Number(form.units_taken) <= Number(form.total_units);
  const ageOk = Number(form.age) >= 14 && Number(form.age) <= 80;
  const studentNoOk = /^\d{1,10}$/.test(form.student_no);
  const canSave = !!pid && !busy && form.student_name.trim() && form.reason
    && form.record_date && studentNoOk && form.type
    && form.started_school_year && form.started_semester && form.address_area && ageOk
    && unitsOk && form.is_scholar !== "" && gwaOk(form.gwa.trim());

  const needle = query.trim().toLowerCase();
  const types = GROUPS.find((g) => g.value === group).types;
  const filtered = records
    .filter((r) => !types || types.includes(r.type))
    .filter((r) => !needle || [r.student_name, r.student_no, r.reason, r.record_date, formatDate(r.record_date)]
      .join(" ").toLowerCase().includes(needle));
  const pager = usePager(filtered, 5, `${group}|${needle}`);

  const refresh = () => { recs.reload(); reps.reload(); };
  const reset = () => { setForm(blank()); setEditId(null); setError(""); };

  const save = async () => {
    setBusy(true); setError(""); setSuccess("");
    const payload = {
      student_name: form.student_name.trim(), student_no: form.student_no.trim(), type: form.type,
      reason: form.reason, record_date: form.record_date, notes: form.notes || null,
      started_school_year: form.started_school_year, started_semester: form.started_semester,
      address_area: form.address_area, age: Number(form.age),
      units_taken: Number(form.units_taken), total_units: Number(form.total_units),
      is_scholar: form.is_scholar === "1", gwa: form.gwa.trim() === "" ? null : Number(form.gwa),
    };
    try {
      if (editId) {
        await api.put(`/retention-records/${editId}`, payload);
        setSuccess("Record updated.");
      } else {
        await api.post("/retention-records", { ...payload, academic_period_id: pid });
        setSuccess(returned
          ? "Record added to the returned batch. Resubmit it to your Dean when you're done."
          : "Record saved as a draft. Submit it to your Dean when you're ready.");
      }
      reset();
      refresh();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const edit = (r) => {
    setEditId(r.id); setSuccess(""); setError("");
    const str = (v) => (v === null || v === undefined ? "" : String(v));
    setForm({
      student_name: r.student_name, reason: r.reason, record_date: r.record_date?.slice(0, 10) ?? "",
      student_no: r.student_no, type: r.type, notes: r.notes ?? "",
      started_school_year: str(r.started_school_year), started_semester: str(r.started_semester),
      address_area: str(r.address_area), age: str(r.age), units_taken: str(r.units_taken), total_units: str(r.total_units),
      is_scholar: r.is_scholar === null || r.is_scholar === undefined ? "" : (r.is_scholar ? "1" : "0"),
      gwa: r.gwa === null || r.gwa === undefined ? "" : Number(r.gwa).toFixed(2),
    });
    window.scrollTo?.(0, 0);
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete the record for ${r.student_name}?`)) return;
    setError("");
    try {
      await api.delete(`/retention-records/${r.id}`);
      refresh();
    } catch (err) {
      setError(apiError(err));
    }
  };

  const submitReport = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      await api.post("/retention-reports", { academic_period_id: pid });
      setSuccess(returned ? "Returned batch resubmitted to your Dean." : "New records submitted to your Dean.");
      refresh();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const editable = (r) => !r.report || r.report.status === "rejected";

  return (
    <>
      <PageHeader crumb="Retention" title="Retention" subtitle="Manually record student movement and reasons for leaving." />

      <Card><RetentionTiles counts={counts} enrolled={enrolled} /></Card>
      {records.length > 0 && <Card><RetentionProfile profile={profileOf(records)} /></Card>}

      {!pid && !recs.loading && (
        <Card><Notice kind="error">There is no active academic period. Ask the System Admin to set one.</Notice></Card>
      )}

      {pid && (
      <Card>
        <h2 className="ap-card-title mb-1">{editId ? "Edit Retention Record" : "New Retention Record"}</h2>
        <p className="ap-hint mb-4" style={{ marginTop: 0 }}>Fields marked <Req /> are required.</p>
        {success && <div className="mb-4"><Notice kind="success">{success}</Notice></div>}
        {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

        <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <div className="ap-form-grid">
            <Field label="Name" required>
              <TextInput value={form.student_name} onChange={(e) => set("student_name")(e.target.value)} placeholder="Enter student name…" />
            </Field>
            <Field label="Student Number" required hint="Numbers only, up to 10 digits.">
              <TextInput value={form.student_no} inputMode="numeric" maxLength={10} placeholder="e.g. 2023000123"
                onChange={(e) => set("student_no")(e.target.value.replace(/\D/g, "").slice(0, 10))} />
            </Field>
            <Field label="School year started" required>
              <SelectInput value={form.started_school_year} onChange={set("started_school_year")} options={startedYearOptions()} placeholder="Select school year…" />
            </Field>
            <Field label="Semester started" required>
              <SelectInput value={form.started_semester} onChange={set("started_semester")} options={STARTED_SEMESTERS} placeholder="Select semester…" />
            </Field>
            <Field label="Address" required>
              <SelectInput value={form.address_area} onChange={set("address_area")} options={ADDRESS_AREAS} placeholder="Inside or outside Tagaytay…" />
            </Field>
            <Field label="Age" required hint={form.age && !ageOk ? "Age must be between 14 and 80." : ""}>
              <NumberInput value={form.age} onChange={set("age")} placeholder="e.g. 20" />
            </Field>
            <Field label="Units taken" required hint={form.units_taken !== "" && form.total_units && !unitsOk ? "Units taken cannot be more than the total units." : ""}>
              <NumberInput value={form.units_taken} onChange={set("units_taken")} placeholder="e.g. 90" />
            </Field>
            <Field label="Total units of the curriculum" required>
              <NumberInput value={form.total_units} onChange={set("total_units")} placeholder="e.g. 160" />
            </Field>
            <Field label="Percent Curriculum (%)" className="span-2"
              hint="Worked out automatically: (units taken ÷ total units) × 100">
              <div className="ap-locked">
                <p className="ap-locked-main">
                  {percent === null || !unitsOk
                    ? "Enter units taken and total units"
                    : `${percent}%  =  (${form.units_taken} ÷ ${form.total_units}) × 100`}
                </p>
              </div>
            </Field>
            <Field label="Scholarship status" required>
              <SelectInput value={form.is_scholar} onChange={set("is_scholar")} options={SCHOLAR_OPTIONS} placeholder="Select status…" />
            </Field>
            <Field label="GWA (optional)"
              hint={gwaOk(form.gwa.trim()) ? "1.00 is the highest, 5.00 the lowest. Leave blank if the student has no grades yet." : "Enter a GWA from 1.00 to 5.00, like 1.75."}>
              <TextInput value={form.gwa} inputMode="decimal" maxLength={4} onChange={(e) => set("gwa")(e.target.value)} placeholder="e.g. 1.75" />
            </Field>
            <Field label="Type" required>
              <SelectInput value={form.type} onChange={set("type")} options={RETENTION_TYPES} placeholder="Select type…" />
            </Field>
            <Field label="Reason" required>
              <SelectInput value={form.reason} onChange={set("reason")} options={RETENTION_REASONS} placeholder="Select reason…" />
            </Field>
            <Field label="Period dropped / transferred / shifted" hint="Set automatically to the current academic period.">
              <div className="ap-locked"><p className="ap-locked-main">{periodText(activePeriod)}</p></div>
            </Field>
            <Field label="Date" required>
              <input type="date" className="ap-input" value={form.record_date} max={todayStr()}
                onChange={(e) => set("record_date")(e.target.value)} />
            </Field>
            <Field label="Notes (optional)" className="span-2">
              <TextArea value={form.notes} onChange={(e) => set("notes")(e.target.value)} placeholder="Add any additional notes…" />
            </Field>
          </div>
          <div className="ap-form-actions">
            <Button icon={Send} onClick={save} disabled={!canSave}>
              {busy ? "Saving…" : editId ? "Update Record" : "Submit Record"}
            </Button>
            <Button variant="ghost" icon={RefreshCw} onClick={reset}>Reset Form</Button>
          </div>
        </fieldset>
      </Card>
      )}

      <Card>
        <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
          <div>
            <h2 className="ap-card-title">Retention records</h2>
            <div className="ap-card-sub flex items-center gap-2 flex-wrap">
              {batches.length === 0 ? "Nothing submitted yet this period." : batches.map((b, i) => (
                <span key={b.id} className="flex items-center gap-1">Batch {i + 1}: <StatusBadge status={b.status} viewer="dh" /></span>
              ))}
            </div>
          </div>
          <div className="flex flex-col items-end gap-2" style={{ marginLeft: "auto" }}>
            {(drafts.length > 0 || returned) && (
              <Button icon={Send} onClick={submitReport} disabled={busy}>
                {returned
                  ? "Resubmit returned batch to Dean"
                  : `Submit ${drafts.length} new record${drafts.length === 1 ? "" : "s"} to Dean`}
              </Button>
            )}
            <PagerNav pager={pager} label="retention records" />
          </div>
        </div>

        {returned && (
          <div className="mb-4"><Notice kind="error">Returned: {returned.rejection_reason}. Fix the records marked "Returned", then resubmit.</Notice></div>
        )}
        {!returned && drafts.length > 0 && (
          <div className="mb-4"><Notice kind="info">
            {drafts.length} draft record{drafts.length === 1 ? "" : "s"} not yet sent. Submit them when you are done so your Dean can review them.
            Records already approved stay final.
          </Notice></div>
        )}

        <div className="ap-toolbar mb-4">
          <SearchBox value={query} onChange={setQuery} placeholder="Search by name, reason, date, or student number…" />
          <Pills label="Record type" options={GROUPS} value={group} onChange={setGroup} />
        </div>

        {recs.loading ? <Loading /> : filtered.length === 0 ? <Empty>No retention records found.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  {["Name", "Student No.", "Type", "Reason", "Date", "Student details", "Status", ""].map((h, i) => (
                    <th key={i} className="py-3 px-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pager.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 strong">{r.student_name}</td>
                    <td className="py-3 px-4">{r.student_no}</td>
                    <td className="py-3 px-4"><TypeBadge type={r.type} /></td>
                    <td className="py-3 px-4">{r.reason}</td>
                    <td className="py-3 px-4">{formatDate(r.record_date)}</td>
                    <td className="py-3 px-4" style={{ minWidth: "16rem" }}>{profileText(r)}</td>
                    <td className="py-3 px-4">
                      {r.report ? <StatusBadge status={r.report.status} viewer="dh" /> : <span className="ap-badge b-neutral">Draft</span>}
                    </td>
                    <td className="py-3 px-4">
                      {editable(r) && (
                        <div className="flex gap-2">
                          <Button small variant="ghost" onClick={() => edit(r)}>Edit</Button>
                          <Button small variant="reject" onClick={() => remove(r)}>Delete</Button>
                        </div>
                      )}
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