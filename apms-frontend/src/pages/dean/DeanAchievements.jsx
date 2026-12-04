import { useEffect, useMemo, useState } from "react";
import { Award, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import api from "../../api/axios";
import useApi, { apiError } from "../../lib/useApi";
import { useAcademic } from "../../context/AcademicContext";
import { programName, schoolYearRanges } from "../../lib/academic";
import {
  blankPerson, blankShared, cellValue, columnsOf, missingIn, missingRequired, optionList, payloadFor,
  payloadFromValues, personFields, sharedFields, singularName, valuesFromRecord,
} from "../../lib/deptAchievements";
import {
  Button, Card, Empty, Field, Loading, LockedPeriod, Notice, PageHeader, PagerNav, Pills, Req, SearchBox, SectionTitle,
  SelectInput, StatusBadge, TextArea, TextInput, usePager,
} from "../../components/ui";

// One input, chosen by the field's `type` from the module configuration.
function FieldInput({ field, value, onChange, programs, compact = false }) {
  const label = field.label.replace(/\s*\(.*\)$/, "").toLowerCase();
  switch (field.type) {
    case "select":
      return <SelectInput value={value} onChange={onChange} options={optionList(field)} placeholder={compact ? "Select…" : `Select ${label}…`} />;
    case "program":
      return <SelectInput value={value} onChange={onChange} placeholder={compact ? "Program…" : "Select program…"}
        options={programs.map((p) => ({ value: String(p.id), label: programName(p) }))} />;
    case "school_year_range":
      return <SelectInput value={value} onChange={onChange} options={schoolYearRanges()} placeholder="Select school year attended…" />;
    case "date":
      return <input type="date" className="ap-input" value={value} onChange={(e) => onChange(e.target.value)} />;
    case "textarea":
      return <TextArea value={value} onChange={(e) => onChange(e.target.value)} placeholder="Add any additional notes…" />;
    default:
      return <TextInput value={value} onChange={(e) => onChange(e.target.value)} placeholder={compact ? field.label : `Enter ${label}…`} />;
  }
}

export default function DeanAchievements() {
  const { user, modules, periods, activePeriod, schoolPrograms, inYear, school } = useAcademic();
  const { data, loading, reload } = useApi("/dept-achievements");
  const programs = schoolPrograms(user?.school_id);

  const [moduleId, setModuleId] = useState(null);
  const [shared, setShared] = useState({});
  const [people, setPeople] = useState([]);
  const [editRecord, setEditRecord] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const module = modules.find((m) => m.id === moduleId) ?? modules[0] ?? null;
  const sharedList = sharedFields(module);
  const personList = personFields(module);

  const resetNew = () => { setShared(blankShared(module)); setPeople([blankPerson(module)]); setError(""); };
  useEffect(() => { resetNew(); setEditRecord(null); }, [module?.id]); // eslint-disable-line

  const isBoard = module?.kind === "board_exam";
  const noun = singularName(module?.name);
  // Board exams hide the period lock, but records still belong to a period.
  const savePeriod = activePeriod ?? [...periods].sort((a, b) => b.id - a.id)[0] ?? null;

  const setPerson = (i, key) => (value) => setPeople((list) => list.map((p, j) => (j === i ? { ...p, [key]: value } : p)));
  const addPerson = () => setPeople((list) => [...list, blankPerson(module)]);
  const removePerson = (i) => setPeople((list) => (list.length > 1 ? list.filter((_, j) => j !== i) : list));

  const filledPeople = people.filter((p) => Object.values(p).some((v) => String(v).trim() !== ""));
  const canSubmit = !!module && !busy && !!savePeriod && filledPeople.length > 0
    && !missingIn(sharedList, shared) && filledPeople.every((p) => !missingIn(personList, p));

  const submit = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      await api.post("/dept-achievements/batch", {
        module_id: module.id,
        academic_period_id: savePeriod.id,
        shared: payloadFor(sharedList, shared),
        people: filledPeople.map((p) => payloadFor(personList, p)),
      });
      setSuccess(`${filledPeople.length} ${filledPeople.length === 1 ? noun : module.name} record${filledPeople.length === 1 ? "" : "s"} sent to the VPAA for approval.`);
      resetNew();
      reload();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (r) => {
    setEditRecord(r); setSuccess(""); setError("");
    setEditValues(valuesFromRecord(module, r));
    window.scrollTo?.(0, 0);
  };

  const resubmit = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      await api.put(`/dept-achievements/${editRecord.id}`, payloadFromValues(module, editValues));
      setSuccess("Record corrected and resubmitted to the VPAA.");
      setEditRecord(null);
      reload();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete the record for ${r.recipient_name}?`)) return;
    try {
      await api.delete(`/dept-achievements/${r.id}`);
      reload();
    } catch (err) {
      setError(apiError(err));
    }
  };

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data
      .filter((r) => r.module_id === module?.id && inYear(r))
      .filter((r) => !needle || (r.recipient_name ?? "").toLowerCase().includes(needle))
      .sort((a, b) => b.id - a.id);
  }, [data, module?.id, query, inYear]);
  const pager = usePager(rows, 5, `${module?.id}|${query.trim().toLowerCase()}`);

  // TOPCIT summary: how many students reached each level, with names.
  const byLevel = useMemo(() => {
    if (module?.kind !== "topcit") return [];
    const live = data.filter((r) => r.module_id === module.id && inYear(r) && r.status !== "rejected");
    return [1, 2, 3, 4, 5].map((lvl) => ({ lvl, people: live.filter((r) => Number(r.topcit_level) === lvl) }));
  }, [data, module, inYear]);

  if (!module) {
    return (
      <>
        <PageHeader crumb="Departmental Achievements" title="Departmental Achievements"
          subtitle={`Achievements and board exam results of ${school?.name ?? "your school"}.`} />
        <Card><Notice kind="info">No departmental achievement module has been set up for your school yet. The System Administrator can configure one.</Notice></Card>
      </>
    );
  }

  const cols = columnsOf(module);

  return (
    <>
      <PageHeader crumb={isBoard ? "Board Exams" : "Departmental Achievements"}
        title={isBoard ? "Board Exams" : "Departmental Achievements"}
        subtitle={module.description || `Record ${school?.name ?? "school"} achievements.`} showYear={!isBoard} />

      {modules.length > 1 && (
        <Card>
          <Pills label="Achievement" value={module.id} onChange={setModuleId}
            options={modules.map((m) => ({ value: m.id, label: m.name }))} />
        </Card>
      )}

      {success && <Notice kind="success">{success}</Notice>}

      {editRecord ? (
        <Card>
          <h2 className="ap-card-title mb-4">Correct · {editRecord.recipient_name}</h2>
          {editRecord.rejection_reason && <div className="mb-4"><Notice kind="error">Returned: {editRecord.rejection_reason}</Notice></div>}
          {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
          <div className="ap-form-grid">
            {module.fields.map((f) => (
              <Field key={f.key} label={f.label} required={!!f.required} className={f.type === "textarea" || f.key === "recipient_name" ? "span-2" : ""}>
                <FieldInput field={f} value={editValues[f.key] ?? ""} programs={programs}
                  onChange={(v) => setEditValues((cur) => ({ ...cur, [f.key]: v }))} />
              </Field>
            ))}
          </div>
          <div className="ap-form-actions">
            <Button icon={Send} onClick={resubmit} disabled={busy || missingRequired(module, editValues)}>
              {busy ? "Saving…" : "Resubmit to VPAA"}
            </Button>
            <Button variant="ghost" onClick={() => { setEditRecord(null); setError(""); }}>Cancel</Button>
          </div>
        </Card>
      ) : (
        <Card>
          <h2 className="ap-card-title mb-1">New {noun} Submission</h2>
          <p className="ap-hint mb-4" style={{ marginTop: 0 }}>Fields marked <Req /> are required. Add at least one name.</p>
          {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

          <div className="ap-form-grid">
            {!isBoard && <LockedPeriod period={activePeriod} />}
            {sharedList.map((f) => (
              <Field key={f.key} label={f.label} required={!!f.required} className={f.type === "textarea" ? "span-2" : ""}>
                <FieldInput field={f} value={shared[f.key] ?? ""} programs={programs}
                  onChange={(v) => setShared((cur) => ({ ...cur, [f.key]: v }))} />
              </Field>
            ))}
          </div>

          <p className="ap-label mt-4">Names ({filledPeople.length})<Req /></p>
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th className="py-3 px-4">#</th>
                  {personList.map((f) => <th key={f.key} className="py-3 px-4">{f.label}{f.required && <Req />}</th>)}
                  <th className="py-3 px-4" />
                </tr>
              </thead>
              <tbody>
                {people.map((p, i) => (
                  <tr key={i}>
                    <td className="py-2 px-4 strong">{i + 1}</td>
                    {personList.map((f) => (
                      <td key={f.key} className="py-2 px-2" style={{ minWidth: f.key === "recipient_name" ? "14rem" : "9rem" }}>
                        <FieldInput field={f} value={p[f.key] ?? ""} onChange={setPerson(i, f.key)} programs={programs} compact />
                      </td>
                    ))}
                    <td className="py-2 px-2">
                      <Button small variant="ghost" icon={Trash2} onClick={() => removePerson(i)} disabled={people.length === 1}
                        aria-label={`Remove name ${i + 1}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Button small variant="ghost" icon={Plus} onClick={addPerson}>Add another name</Button>
          </div>

          <div className="ap-form-actions">
            <Button icon={Send} onClick={submit} disabled={!canSubmit}>
              {busy ? "Saving…" : filledPeople.length > 1 ? `Submit ${filledPeople.length} Names` : "Submit"}
            </Button>
            <Button variant="ghost" icon={RefreshCw} onClick={resetNew}>Clear</Button>
          </div>
        </Card>
      )}

      {module.kind === "topcit" && (
        <Card>
          <SectionTitle icon={Award} tone="orange" title="TOPCIT results by level"
            subtitle="Students recorded per level this academic year (returned records excluded)." />
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead><tr>{["Level", "Total", "Students (year level)"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr></thead>
              <tbody>
                {byLevel.map(({ lvl, people: list }) => (
                  <tr key={lvl}>
                    <td className="py-3 px-4 strong">Level {lvl}</td>
                    <td className="py-3 px-4">{list.length}</td>
                    <td className="py-3 px-4">
                      {list.length === 0 ? "—" : list.map((p) => `${p.recipient_name}${p.year_level ? ` (${p.year_level})` : ""}`).join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
          <h2 className="ap-card-title">Recorded {module.name}</h2>
          <PagerNav pager={pager} label="records" />
        </div>
        <div className="mb-4"><SearchBox value={query} onChange={setQuery} placeholder="Search a name…" /></div>
        {loading ? <Loading /> : rows.length === 0 ? <Empty>No {module.name} records yet.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>{[...cols.map((c) => c.label), "Status", ""].map((h, i) => <th key={i} className="py-3 px-4">{h}</th>)}</tr>
              </thead>
              <tbody>
                {pager.rows.map((r) => (
                  <tr key={r.id}>
                    {cols.map((c, i) => (
                      <td key={c.key} className={`py-3 px-4 ${i === 0 ? "strong" : ""}`}>{cellValue(r, c, programs)}</td>
                    ))}
                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} viewer="dean" flow="dean" />
                      {r.status === "rejected" && <p className="ap-hint" style={{ color: "#9b1c40" }}>{r.rejection_reason}</p>}
                    </td>
                    <td className="py-3 px-4">
                      {r.status !== "approved" && (
                        <div className="flex gap-2">
                          {r.status === "rejected" && <Button small variant="ghost" onClick={() => startEdit(r)}>Correct</Button>}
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
