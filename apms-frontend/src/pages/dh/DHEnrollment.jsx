import { useState } from "react";
import { Pencil, RefreshCw, Send } from "lucide-react";
import api from "../../api/axios";
import useApi, { apiError } from "../../lib/useApi";
import { useAcademic } from "../../context/AcademicContext";
import { num } from "../../lib/format";
import EnrollmentGrid, { GRID, gridTotals } from "../../components/EnrollmentGrid";
import {
  Button, Card, Empty, Field, Loading, LockedPeriod, Notice, PageHeader, PagerNav, Req, SectionTitle, StatusBadge, TextArea, usePager,
} from "../../components/ui";

const blank = () => ({ notes: "", ...Object.fromEntries(GRID.map((k) => [k, ""])) });
const n = (v) => Number(v || 0);

export default function DHEnrollment() {
  const { activePeriod } = useAcademic();
  const { data: rows, loading, reload } = useApi("/enrollment");
  const [form, setForm] = useState(blank());
  const [editId, setEditId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const setCell = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const history = [...rows].sort((a, b) => b.id - a.id);
  const pager = usePager(history, 5);
  const { total } = gridTotals(form);

  // One report per program per period. Once it exists it is shown as view-only,
  // unless the Dean or VPAA returned it and the Department Head is fixing it.
  const mine = activePeriod ? rows.find((r) => r.academic_period_id === activePeriod.id) : null;
  const showForm = !!activePeriod && (!mine || editId === mine.id);
  const canSubmit = showForm && !busy && total > 0;

  const reset = () => { setForm(blank()); setEditId(null); setError(""); };

  const startEdit = (row) => {
    setEditId(row.id); setSuccess(""); setError("");
    setForm({ notes: row.notes ?? "", ...Object.fromEntries(GRID.map((k) => [k, String(row[k] ?? 0)])) });
    window.scrollTo?.(0, 0);
  };

  const submit = async () => {
    setBusy(true); setError(""); setSuccess("");
    const payload = {
      academic_period_id: activePeriod.id,
      notes: form.notes || null,
      ...Object.fromEntries(GRID.map((k) => [k, n(form[k])])),
    };
    try {
      if (editId) {
        await api.put(`/enrollment/${editId}`, payload);
        setSuccess("Enrollment data corrected and resubmitted to your Dean.");
      } else {
        await api.post("/enrollment", payload);
        setSuccess("Enrollment data submitted to your Dean.");
      }
      reset();
      reload();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader crumb="Enrollment Data" title="Enrollment Data" subtitle="Submit enrollment data for your program." />

      {success && <Notice kind="success">{success}</Notice>}

      {!activePeriod && !loading && (
        <Card><Notice kind="error">There is no active academic period. Ask the System Admin to set one.</Notice></Card>
      )}

      {showForm && (
        <Card>
          <h2 className="ap-card-title mb-1">{editId ? "Correct & Resubmit" : "New Submission"}</h2>
          <p className="ap-hint mb-4" style={{ marginTop: 0 }}>Fields marked <Req /> are required.</p>
          {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
          {editId && mine?.rejection_reason && (
            <div className="mb-4"><Notice kind="error">Returned: {mine.rejection_reason}</Notice></div>
          )}
          <div className="ap-form-grid">
            <LockedPeriod period={activePeriod} />
            <div className="span-2">
              <p className="ap-label">New and old students per year level<Req /></p>
              <EnrollmentGrid values={form} onChange={setCell} />
            </div>
            <Field label="Notes (optional)" className="span-2">
              <TextArea value={form.notes} onChange={(e) => setCell("notes", e.target.value)} placeholder="Add any notes here…" />
            </Field>
          </div>
          <div className="ap-form-actions">
            <Button icon={Send} onClick={submit} disabled={!canSubmit}>
              {busy ? "Saving…" : editId ? "Resubmit to Dean" : "Submit Enrollment Data"}
            </Button>
            <Button variant="ghost" icon={RefreshCw} onClick={editId ? reset : () => setForm(blank())}>
              {editId ? "Cancel" : "Reset Form"}
            </Button>
          </div>
        </Card>
      )}

      {mine && editId !== mine.id && (
        <Card>
          <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
            <div>
              <h2 className="ap-card-title">This period's submission</h2>
              <p className="ap-card-sub">
                {activePeriod.school_year.replace("-", "–")} · {activePeriod.semester} Semester · <StatusBadge status={mine.status} viewer="dh" />
              </p>
            </div>
            {mine.status === "rejected" && <Button icon={Pencil} onClick={() => startEdit(mine)}>Correct &amp; Resubmit</Button>}
          </div>
          <div className="mb-4">
            {mine.status === "rejected"
              ? <Notice kind="error">Returned by your Dean or the VPAA: {mine.rejection_reason ?? "no reason given"}</Notice>
              : <Notice kind="info">{mine.status === "approved" ? "Approved. This report is final and view-only." : "Submitted. It is view-only while it is being reviewed."}</Notice>}
          </div>
          <EnrollmentGrid values={mine} />
          {mine.notes && <p className="ap-hint mt-3">Notes: {mine.notes}</p>}
        </Card>
      )}

      <Card>
        <SectionTitle title="Your enrollment reports" subtitle="Newest first." right={<PagerNav pager={pager} label="reports" />} />
        {loading ? <Loading /> : rows.length === 0 ? <Empty>No enrollment reports yet.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>{["Period", "Total Students", "New / Old", "Status"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr>
              </thead>
              <tbody>
                {pager.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 strong">{r.academic_period?.school_year?.replace("-", "–")} · {r.academic_period?.semester}</td>
                    <td className="py-3 px-4">{num(r.total_enrolled)}</td>
                    <td className="py-3 px-4">{num(r.new_students)} / {num(r.old_students)}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} viewer="dh" />
                      {r.status === "rejected" && <p className="ap-hint" style={{ color: "#9b1c40" }}>{r.rejection_reason}</p>}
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
