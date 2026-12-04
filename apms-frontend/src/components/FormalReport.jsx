import { RETENTION_TYPES, programName } from "../lib/academic";
import { cellValue } from "../lib/deptAchievements";
import { formatDate, num } from "../lib/format";
import { achievementDetails, collegeSummary, departmentSummary, enrollmentTrend, facultyCounts } from "../lib/presidentData";
import { getUser } from "../lib/session";
import schoolLogo from "../assets/school-logo.png";
import { ColumnChart, TrendChart } from "./charts";
import PieChart from "./PieChart";

/*
 * The printed Academic Performance Report, laid out like a formal office document:
 * letterhead, numbered sections, bordered tables, figure captions and signature
 * lines. Shown on screen as a paper preview and printed as is.
 * scope: "all" for the whole college, or a school id for one department.
 */

const ROLE_TITLES = {
  president: "College President", vpaa: "Vice President for Academic Affairs", dean: "Dean",
  department_head: "Department Head", system_admin: "System Administrator",
};
const SEM_WORDS = { "1st": "First Semester", "2nd": "Second Semester", Summer: "Summer Term" };
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

const share = (part, whole) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : "0.0%");
// "+12.5%", "−3.0%", "No change", "New" or "—" for the Change column.
function change(now, before) {
  if (before === null || before === undefined) return "—";
  const a = Number(now ?? 0); const b = Number(before ?? 0);
  if (a === b) return "No change";
  if (b === 0) return "New";
  const p = ((a - b) / b) * 100;
  return `${p > 0 ? "+" : "−"}${Math.abs(p).toFixed(1)}%`;
}
const ptsChange = (now, before) => (before === null || before === undefined ? "—"
  : now === before ? "No change" : `${now > before ? "+" : "−"}${Math.abs(now - before)} pts`);

function selectionWords({ pickedPeriod, year }) {
  if (pickedPeriod) return `Academic Year ${pickedPeriod.school_year.replace("-", "–")}, ${SEM_WORDS[pickedPeriod.semester] ?? pickedPeriod.semester}`;
  return year ? `Academic Year ${year.replace("-", "–")} (whole year)` : "All academic periods";
}

function Table({ head, rows, foot, numeric = [], caption }) {
  return (
    <table className="ap-doc-table">
      {caption && <caption>{caption}</caption>}
      <thead><tr>{head.map((h, i) => <th key={i} className={numeric.includes(i) ? "num" : ""}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0
          ? <tr><td colSpan={head.length} className="empty">No approved data for this period.</td></tr>
          : rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={numeric.includes(j) ? "num" : ""}>{c}</td>)}</tr>)}
      </tbody>
      {foot && <tfoot><tr>{foot.map((c, j) => <td key={j} className={numeric.includes(j) ? "num" : ""}>{c}</td>)}</tr></tfoot>}
    </table>
  );
}

const Figure = ({ n, title, children }) => (
  <figure className="ap-doc-figure">
    {children}
    <figcaption>Figure {n}. {title}</figcaption>
  </figure>
);

function compliance(logs) {
  const held = logs.filter((l) => l.verdict === "complied").length;
  return logs.length ? Math.round((held / logs.length) * 100) : null;
}
const verdictCount = (logs, v) => logs.filter((l) => l.verdict === v).length;

// Enrollment and retention per program, with full course names.
function ProgramTable({ summary }) {
  const rows = summary.perProgram.map(({ p, e, dropped, tIn, tOut, sIn, sOut }) => [
    programName(p), e ? num(e.total_enrolled) : "—", e ? num(e.new_students) : "—", e ? num(e.old_students) : "—",
    num(dropped), `${num(tIn)} / ${num(tOut)}`, `${num(sIn)} / ${num(sOut)}`,
  ]);
  return (
    <Table head={["Program", "Total Students", "New", "Old", "Dropped", "Transferees In / Out", "Shiftees In / Out"]}
      numeric={[1, 2, 3, 4, 5, 6]} rows={rows}
      foot={["Total", num(summary.totalEnrolled), num(summary.perProgram.reduce((t, x) => t + Number(x.e?.new_students ?? 0), 0)),
        num(summary.perProgram.reduce((t, x) => t + Number(x.e?.old_students ?? 0), 0)),
        num(summary.perProgram.reduce((t, x) => t + x.dropped, 0)), "", ""]} />
  );
}

function FacultyRow(label, f) {
  return [label, num(f.total), num(f.fullTime), num(f.partTime), num(f.masteral), num(f.doctorate), num(f.takingMasteral), num(f.takingDoctorate)];
}
const FACULTY_HEAD = ["", "Total", "Full-time", "Part-time", "Master's", "Doctorate", "Taking Master's", "Taking Doctorate"];

function AchievementList({ rows, showSchool }) {
  const sorted = [...rows].sort((a, b) => String(a.school?.code).localeCompare(String(b.school?.code))
    || String(a.module?.name).localeCompare(String(b.module?.name))
    || String(a.recipient_name).localeCompare(String(b.recipient_name)));
  return (
    <Table head={["No.", "Name", ...(showSchool ? ["School"] : []), "Achievement", "Details"]} numeric={[0]}
      rows={sorted.map((r, i) => [i + 1, r.recipient_name, ...(showSchool ? [r.school?.code ?? "—"] : []), r.module?.name ?? "—", achievementDetails(r, cellValue)])} />
  );
}

function InstructorTable({ logs }) {
  const map = new Map();
  logs.forEach((l) => {
    const key = `${l.instructor_name.toLowerCase()}|${l.program_id}`;
    const row = map.get(key) ?? { name: l.instructor_name, program: l.program, total: 0, held: 0, early: 0, cancelled: 0, unavailable: 0 };
    row.total += 1;
    if (l.verdict === "complied") row.held += 1;
    if (l.verdict === "early_dismissal") row.early += 1;
    if (l.verdict === "cancelled_by_instructor") row.cancelled += 1;
    if (l.verdict === "instructor_unavailable") row.unavailable += 1;
    map.set(key, row);
  });
  const rows = [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Table head={["Instructor", "Program", "Classes Monitored", "Held", "Early Dismissal", "Cancelled", "Unavailable", "Compliance"]}
      numeric={[2, 3, 4, 5, 6, 7]}
      rows={rows.map((r) => [r.name, r.program ? programName(r.program) : "—", num(r.total), num(r.held), num(r.early),
        num(r.cancelled), num(r.unavailable), `${Math.round((r.held / r.total) * 100)}%`])} />
  );
}

function Department({ school, now, before, logs, number, standalone }) {
  const h = (i, text) => (standalone ? <h2 className="ap-doc-h1">{ROMAN[i]}. {text}</h2> : <h3 className="ap-doc-h2">{i + 1}. {text}</h3>);
  return (
    <>
      {!standalone && <h2 className="ap-doc-h1">{number}. {school.name} ({school.code})</h2>}
      {standalone && (
        <>
          {h(0, "Summary")}
          <Table head={["Indicator", "Current", "Previous", "Change"]} numeric={[1, 2, 3]} rows={[
            ["Total enrollees", num(now.totalEnrolled), before ? num(before.totalEnrolled) : "—", change(now.totalEnrolled, before?.totalEnrolled)],
            ["Dropped students", num(now.perProgram.reduce((t, x) => t + x.dropped, 0)),
              before ? num(before.perProgram.reduce((t, x) => t + x.dropped, 0)) : "—",
              change(now.perProgram.reduce((t, x) => t + x.dropped, 0), before ? before.perProgram.reduce((t, x) => t + x.dropped, 0) : null)],
            ["Faculty on record", num(now.faculty.total), before ? num(before.faculty.total) : "—", change(now.faculty.total, before?.faculty.total)],
            ["Approved achievements", num(now.achievements.length), before ? num(before.achievements.length) : "—", change(now.achievements.length, before?.achievements.length)],
            ["Classes held as scheduled", compliance(logs.now) === null ? "—" : `${compliance(logs.now)}%`,
              compliance(logs.before) === null ? "—" : `${compliance(logs.before)}%`, ptsChange(compliance(logs.now), compliance(logs.before))],
          ]} />
        </>
      )}
      {h(standalone ? 1 : 0, "Enrollment and Retention per Program")}
      <ProgramTable summary={now} />
      {h(standalone ? 2 : 1, "Faculty Employment Status")}
      <Table head={FACULTY_HEAD} numeric={[1, 2, 3, 4, 5, 6, 7]} rows={[FacultyRow(school.code, now.faculty)]} />
      {h(standalone ? 3 : 2, "Departmental Achievements")}
      <AchievementList rows={now.achievements} showSchool={false} />
      {h(standalone ? 4 : 3, "Class Monitoring")}
      <InstructorTable logs={logs.now} />
    </>
  );
}

export default function FormalReport({ data, academic, scope = "all" }) {
  const { schools, programs, periods, modules, inYear, inPrevious, hasPrevious, previousLabel } = academic;
  const me = getUser();
  const allSchools = scope === "all";
  const picked = allSchools ? schools : schools.filter((s) => String(s.id) === String(scope));
  const c = collegeSummary(data, { schools, programs, periods, inYear });
  const b = hasPrevious ? collegeSummary(data, { schools, programs, periods, inYear: inPrevious }) : null;
  const prevName = hasPrevious ? previousLabel : "no earlier period";
  const dept = (s, sel) => departmentSummary(data, s.id, { programs, modules, inYear: sel });
  const logsOf = (s, sel) => data.logs.filter((l) => sel(l) && l.school_id === s.id);
  const approvedEmp = (sel) => data.emp.filter((r) => r.status === "approved" && sel(r));
  const trend = enrollmentTrend(data.enr, academic);
  const prepared = formatDate(new Date());
  const title = allSchools ? "Academic Performance Report" : "Department Performance Report";

  let fig = 0;
  const nextFig = () => { fig += 1; return fig; };

  const retentionIn = (sel) => data.ret.filter((r) => r.status === "approved" && sel(r));
  const typeCount = (rows, type, schoolId = null) => rows
    .filter((r) => schoolId === null || r.school_id === schoolId)
    .reduce((t, r) => t + Number(r.type_counts?.[type] ?? 0), 0);
  const retNow = retentionIn(inYear);
  const retBefore = hasPrevious ? retentionIn(inPrevious) : null;
  const yearTotal = (row) => row.values.reduce((t, v) => t + Number(v || 0), 0);
  const heldNow = compliance(c.logs);
  const heldBefore = b ? compliance(b.logs) : null;

  return (
    <article className="ap-paper">
      <header className="ap-doc-letterhead">
        <img src={schoolLogo} alt="" />
        <div>
          <p className="ap-doc-school">City College of Tagaytay</p>
          <p className="ap-doc-sub">Tagaytay City, Cavite</p>
          <p className="ap-doc-sub">Academic Performance Monitoring System</p>
        </div>
      </header>

      <div className="ap-doc-title">
        <h1>{title}</h1>
        <p>{allSchools ? "Whole College" : `${picked[0]?.name ?? ""} (${picked[0]?.code ?? ""})`}</p>
        <p>{selectionWords(academic)}</p>
      </div>

      <table className="ap-doc-meta">
        <tbody>
          <tr><th>Date prepared</th><td>{prepared}</td><th>Basis</th><td>Fully approved reports only</td></tr>
          <tr><th>Prepared by</th><td>{me?.name ?? "—"}</td><th>Compared with</th><td>{hasPrevious ? previousLabel : "No earlier period on record"}</td></tr>
        </tbody>
      </table>

      {allSchools ? (
        <>
          <h2 className="ap-doc-h1">I. Executive Summary</h2>
          <p className="ap-doc-p">
            For {selectionWords(academic).replace("Academic Year", "academic year")}, the College recorded <b>{num(c.totalEnrolled)}</b> enrollees
            based on the latest approved enrollment report of {num(c.reporting)} out of {num(c.programCount)} programs
            {b ? <>, compared with {num(b.totalEnrolled)} in {prevName} ({change(c.totalEnrolled, b.totalEnrolled).toLowerCase()})</> : null}.
            Approved retention reports list <b>{num(c.dropouts)}</b> dropped student{c.dropouts === 1 ? "" : "s"}.
            {heldNow !== null ? <> Instructors held <b>{heldNow}%</b> of the {num(c.logs.length)} monitored classes as scheduled{heldBefore !== null ? <> ({heldBefore}% in {prevName})</> : null}.</> : null}
            {" "}{num(c.achievements.length)} departmental achievement{c.achievements.length === 1 ? " was" : "s were"} approved.
          </p>
          <Table caption="Table 1. Key indicators" head={["Indicator", "Current", `Previous (${prevName})`, "Change"]} numeric={[1, 2, 3]} rows={[
            ["Total enrollees", num(c.totalEnrolled), b ? num(b.totalEnrolled) : "—", change(c.totalEnrolled, b?.totalEnrolled)],
            ["Programs with an approved report", `${c.reporting} of ${c.programCount}`, b ? `${b.reporting} of ${b.programCount}` : "—", change(c.reporting, b?.reporting)],
            ["Dropped students", num(c.dropouts), b ? num(b.dropouts) : "—", change(c.dropouts, b?.dropouts)],
            ["Faculty on record", num(c.faculty.total), b ? num(b.faculty.total) : "—", change(c.faculty.total, b?.faculty.total)],
            ["Classes held as scheduled", heldNow === null ? "—" : `${heldNow}%`, heldBefore === null ? "—" : `${heldBefore}%`, ptsChange(heldNow, heldBefore)],
            ["Approved achievements", num(c.achievements.length), b ? num(b.achievements.length) : "—", change(c.achievements.length, b?.achievements.length)],
          ]} />

          <h2 className="ap-doc-h1">II. Enrollment</h2>
          <h3 className="ap-doc-h2">A. Enrollees per School</h3>
          <Table caption="Table 2. Enrollees per school" head={["School", "Enrollees", "Share", "Previous", "Change"]} numeric={[1, 2, 3, 4]}
            rows={c.bySchool.map((s, i) => [`${s.label} · ${s.name}`, num(s.value), share(s.value, c.totalEnrolled),
              b ? num(b.bySchool[i]?.value) : "—", change(s.value, b?.bySchool[i]?.value)])}
            foot={["Total", num(c.totalEnrolled), c.totalEnrolled ? "100.0%" : "0.0%", b ? num(b.totalEnrolled) : "—", change(c.totalEnrolled, b?.totalEnrolled)]} />
          {c.totalEnrolled > 0 && (
            <Figure n={nextFig()} title="Distribution of enrollees per school">
              <PieChart rows={c.bySchool} size={190} title="Enrollees per school" centerLabel="enrollees" />
            </Figure>
          )}

          <h3 className="ap-doc-h2">B. Enrollees by Year Level</h3>
          <Table caption="Table 3. Enrollees by year level and school" head={["Year Level", ...schools.map((s) => s.code), "Total", "Previous"]}
            numeric={schools.map((_, i) => i + 1).concat([schools.length + 1, schools.length + 2])}
            rows={c.byYear.map((r, i) => [r.label, ...r.values.map(num), num(yearTotal(r)), b ? num(yearTotal(b.byYear[i])) : "—"])}
            foot={["Total", ...schools.map((_, i) => num(c.byYear.reduce((t, r) => t + Number(r.values[i] || 0), 0))),
              num(c.byYear.reduce((t, r) => t + yearTotal(r), 0)), b ? num(b.byYear.reduce((t, r) => t + yearTotal(r), 0)) : "—"]} />
          {c.totalEnrolled > 0 && (
            <Figure n={nextFig()} title={`Enrollees by year level${b ? `, current and ${prevName}` : ""}`}>
              <ColumnChart height={230} label="Enrollees by year level" categories={c.byYear.map((r) => r.label)}
                series={[
                  ...(b ? [{ name: `Previous · ${prevName}`, color: "#9aa5b1", ghost: true, values: b.byYear.map(yearTotal) }] : []),
                  { name: "Current", color: "#8b1a3d", values: c.byYear.map(yearTotal) },
                ]} />
            </Figure>
          )}

          <h3 className="ap-doc-h2">C. Enrollment Trend</h3>
          <Table caption="Table 4. College-wide enrollees per period" head={["Period", "Enrollees", "Change from the period before"]} numeric={[1, 2]}
            rows={trend.map((p, i) => [`${p.label}${p.tag ? ` (${p.tag.toLowerCase()})` : ""}`, num(p.value), i === 0 ? "—" : change(p.value, trend[i - 1].value)])} />
          {trend.length > 1 && (
            <Figure n={nextFig()} title="College-wide enrollees over time (the selected period is marked)">
              <TrendChart height={220} points={trend} color="#8b1a3d" label="Enrollees over time" />
            </Figure>
          )}

          <h2 className="ap-doc-h1">III. Retention</h2>
          <Table caption="Table 5. Students per retention type and school" head={["Type", ...schools.map((s) => s.code), "Total", "Previous"]}
            numeric={schools.map((_, i) => i + 1).concat([schools.length + 1, schools.length + 2])}
            rows={RETENTION_TYPES.map((t) => [t.label, ...schools.map((s) => num(typeCount(retNow, t.value, s.id))),
              num(typeCount(retNow, t.value)), retBefore ? num(typeCount(retBefore, t.value)) : "—"])} />

          <h2 className="ap-doc-h1">IV. Faculty Employment Status</h2>
          <Table caption="Table 6. Approved faculty records per school" head={["School", ...FACULTY_HEAD.slice(1)]} numeric={[1, 2, 3, 4, 5, 6, 7]}
            rows={schools.map((s) => FacultyRow(s.code, facultyCounts(approvedEmp((r) => inYear(r) && r.school_id === s.id))))}
            foot={FacultyRow("Total", c.faculty)} />

          <h2 className="ap-doc-h1">V. Class Monitoring</h2>
          <Table caption="Table 7. Monitored classes per school" head={["School", "Monitored", "Held", "Early Dismissal", "Cancelled", "Unavailable", "Compliance", "Previous"]}
            numeric={[1, 2, 3, 4, 5, 6, 7]}
            rows={schools.filter((s) => c.logs.some((l) => l.school_id === s.id) || b?.logs.some((l) => l.school_id === s.id)).map((s) => {
              const mine = c.logs.filter((l) => l.school_id === s.id);
              const was = b ? compliance(b.logs.filter((l) => l.school_id === s.id)) : null;
              return [s.code, num(mine.length), num(verdictCount(mine, "complied")), num(verdictCount(mine, "early_dismissal")),
                num(verdictCount(mine, "cancelled_by_instructor")), num(verdictCount(mine, "instructor_unavailable")),
                compliance(mine) === null ? "—" : `${compliance(mine)}%`, was === null ? "—" : `${was}%`];
            })}
            foot={["Total", num(c.logs.length), num(verdictCount(c.logs, "complied")), num(verdictCount(c.logs, "early_dismissal")),
              num(verdictCount(c.logs, "cancelled_by_instructor")), num(verdictCount(c.logs, "instructor_unavailable")),
              heldNow === null ? "—" : `${heldNow}%`, heldBefore === null ? "—" : `${heldBefore}%`]} />

          <h2 className="ap-doc-h1">VI. Departmental Achievements</h2>
          <AchievementList rows={c.achievements} showSchool />

          <div className="ap-doc-break" />
          <h2 className="ap-doc-h1 ap-doc-annex">Annex. Department Reports</h2>
          {picked.map((s, i) => (
            <section key={s.id} className={i > 0 ? "ap-doc-dept ap-doc-break-before" : "ap-doc-dept"}>
              <Department school={s} number={String.fromCharCode(65 + i)} now={dept(s, inYear)}
                logs={{ now: logsOf(s, inYear), before: [] }} />
            </section>
          ))}
        </>
      ) : picked[0] ? (
        <Department school={picked[0]} standalone now={dept(picked[0], inYear)}
          before={hasPrevious ? dept(picked[0], inPrevious) : null}
          logs={{ now: logsOf(picked[0], inYear), before: hasPrevious ? logsOf(picked[0], inPrevious) : [] }} />
      ) : null}

      <section className="ap-doc-signs">
        <div><p>Prepared by:</p><span>{me?.name ?? ""}</span><small>{ROLE_TITLES[me?.role] ?? ""}</small></div>
        <div><p>Noted by:</p><span /><small>Vice President for Academic Affairs</small></div>
        <div><p>Approved by:</p><span /><small>College President</small></div>
      </section>

      <footer className="ap-doc-foot">
        Generated by the Academic Performance Monitoring System on {prepared}. Figures are based on fully approved submissions
        for {selectionWords(academic)}{hasPrevious ? `; "Previous" refers to ${previousLabel}` : ""}.
      </footer>
    </article>
  );
}
