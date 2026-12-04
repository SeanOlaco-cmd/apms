import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftRight, ArrowRight, RefreshCw, UserCheck, UserMinus, UserPlus, Users } from "lucide-react";
import useApi from "../../lib/useApi";
import { useAcademic } from "../../context/AcademicContext";
import { countTypes } from "../../components/RetentionTiles";
import { formatDate, latestBy, num, pct } from "../../lib/format";
import { periodShort } from "../../lib/academic";
import { enrollmentTrend } from "../../lib/presidentData";
import { EnrollmentTrend } from "../../components/EnrollmentCharts";
import {
  Card, Empty, Loading, Notice, PageHeader, SearchBox, SectionTitle, Tile, TileGrid, TypeBadge,
} from "../../components/ui";

export default function DHOverview() {
  const navigate = useNavigate();
  const academic = useAcademic();
  const { inYear, inPrevious, hasPrevious, previousLabel, activePeriod, program, periods } = academic;
  const enr = useApi("/enrollment");
  const recs = useApi("/retention-records");
  const [query, setQuery] = useState("");

  // Returned reports don't count anywhere on the overview — they are sent
  // back for correction, so their numbers aren't valid yet.
  const valid = enr.data.filter((r) => r.status !== "rejected");

  // The latest semester's report inside the selected academic year.
  const current = latestBy(valid.filter(inYear));
  const previous = current
    ? latestBy(valid.filter((r) => Number(r.academic_period_id) < Number(current.academic_period_id)))
    : null;
  const previousPeriodLabel = previous
    ? periodShort(previous.academic_period ?? periods.find((p) => p.id === Number(previous.academic_period_id))) : "";
  const total = Number(current?.total_enrolled ?? 0);
  const trend = enrollmentTrend(valid, { ...academic, programs: program ? [program] : [] }, () => true,
    ["pending", "dean_approved", "approved"]);

  // Same rule for retention: skip records whose report was returned.
  const records = recs.data.filter((r) => inYear(r) && r.report?.status !== "rejected");
  const c = countTypes(records);
  const before = hasPrevious ? countTypes(recs.data.filter((r) => inPrevious(r) && r.report?.status !== "rejected")) : null;
  const needle = query.trim().toLowerCase();
  const recent = [...records]
    .filter((r) => !needle || [r.student_name, r.student_no, r.reason, r.record_date, formatDate(r.record_date)]
      .join(" ").toLowerCase().includes(needle))
    .sort((a, b) => String(b.record_date).localeCompare(String(a.record_date)))
    .slice(0, needle ? 10 : 5);

  const note = (n) => `${pct(n, total)} of enrollees`;

  return (
    <>
      <PageHeader eyebrow="Department Head Dashboard" title="Department Overview"
        subtitle="Monitor student enrollment and retention performance for your department." />

      <Notice kind={activePeriod ? "info" : "error"}>
        {activePeriod
          ? <>Current period: <strong>{activePeriod.school_year.replace("-", "–")} · {activePeriod.semester === "Summer" ? "Summer" : `${activePeriod.semester} Semester`}</strong>. New reports are filed under this period.</>
          : "There is no active academic period yet. Ask the System Admin to set one."}
      </Notice>

      <Card>
        <SectionTitle icon={Users} tone="green" title="Enrollment Data" subtitle="Total number of enrollees in your department." />
        {enr.loading ? <Loading /> : (
          <TileGrid min="10rem">
            <Tile icon={Users} tone="lavender" label="Total Enrollees" value={num(total)}
              delta={{ now: total, before: previous ? previous.total_enrolled : null, label: previousPeriodLabel }} />
            <Tile icon={UserPlus} tone="green" label="New Students" value={num(current?.new_students)} note={note(current?.new_students)}
              delta={{ now: current?.new_students ?? 0, before: previous ? previous.new_students : null, label: previousPeriodLabel }} />
            <Tile icon={UserCheck} tone="orange" label="Old Students" value={num(current?.old_students)} note={note(current?.old_students)}
              delta={{ now: current?.old_students ?? 0, before: previous ? previous.old_students : null, label: previousPeriodLabel }} />
          </TileGrid>
        )}
        {!enr.loading && !current && <p className="ap-hint mt-3">No enrollment report for this academic year yet.</p>}
      </Card>

      <Card>
        <SectionTitle icon={Users} tone="orange" title="Enrollment Trend"
          subtitle="Your program's enrollees over time (returned reports excluded). The selected period is highlighted." />
        {enr.loading ? <Loading /> : <EnrollmentTrend points={trend} emptyText="No enrollment reports yet." />}
      </Card>

      <Card>
        <SectionTitle icon={RefreshCw} tone="green" title="Retention"
          subtitle="Track dropped, shiftee, and transferee students in your department." />
        <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(20rem, 1fr))" }}>
          <div className="grid gap-3">
            <TileGrid min="8.5rem">
              <Tile icon={UserMinus} tone="red" label="Dropped" value={num(c.dropped)} note={note(c.dropped)}
                delta={{ now: c.dropped, before: before ? before.dropped : null, invert: true, label: previousLabel }} />
              <Tile icon={ArrowLeftRight} tone="purple" label="Shiftee" value={num(c.shiftees)} note={note(c.shiftees)} />
              <Tile icon={ArrowLeftRight} tone="blue" label="Transferee" value={num(c.transferees)} note={note(c.transferees)} />
            </TileGrid>
            <TileGrid min="7rem">
              <Tile small label="Transferee In" value={num(c.transferee_in)} />
              <Tile small label="Transferee Out" value={num(c.transferee_out)} />
              <Tile small label="Total Transferee" value={num(c.transferees)} />
              <Tile small label="Shiftee In" value={num(c.shiftee_in)} />
              <Tile small label="Shiftee Out" value={num(c.shiftee_out)} />
              <Tile small label="Total Shiftee" value={num(c.shiftees)} />
              <Tile small label="Total Dropout" value={num(c.dropped)} />
            </TileGrid>
          </div>

          <div className="min-w-0">
            <SearchBox value={query} onChange={setQuery} placeholder="Search by name, reason, date, or student number…" />
            <div className="flex items-center justify-between mt-4 mb-2">
              <h3 className="ap-card-title" style={{ fontSize: "1rem" }}>Recent Retention Records</h3>
              <button type="button" className="ap-crumb" onClick={() => navigate("/dh/retention")}>
                View All <ArrowRight size={14} />
              </button>
            </div>
            {recs.loading ? <Loading /> : recent.length === 0 ? <Empty>No retention records yet.</Empty> : (
              <div className="ap-table-wrap">
                <table className="ap-table">
                  <thead>
                    <tr>{["Name", "Reason", "Date", "Student No.", "Type"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {recent.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4 strong">{r.student_name}</td>
                        <td className="py-3 px-4">{r.reason}</td>
                        <td className="py-3 px-4">{formatDate(r.record_date)}</td>
                        <td className="py-3 px-4">{r.student_no}</td>
                        <td className="py-3 px-4"><TypeBadge type={r.type} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}