import { useState } from "react";
import { Award, Briefcase, ClipboardList, PieChart as PieIcon, Presentation, Printer, UserMinus, Users } from "lucide-react";
import { useAcademic } from "../../context/AcademicContext";
import { formatDate, num } from "../../lib/format";
import { cellValue } from "../../lib/deptAchievements";
import {
  achievementDetails, collegeSummary, departmentSummary, selectionLabel, usePresidentData,
} from "../../lib/presidentData";
import { printPage } from "../../lib/print";
import ClassMonitoringAnalytics from "../../components/ClassMonitoringAnalytics";
import DepartmentReport, { FacultyTiles } from "../../components/DepartmentReport";
import PieChart from "../../components/PieChart";
import PresentationMode from "../../components/PresentationMode";
import {
  Button, Card, Empty, GroupedBars, Loading, Notice, PageHeader, Pills, SectionTitle, Tile, TileGrid,
} from "../../components/ui";

function CollegeTiles({ c }) {
  return (
    <TileGrid min="10rem">
      <Tile icon={Users} tone="lavender" label="Total Enrollees" value={num(c.totalEnrolled)} note="latest approved report per program" />
      <Tile icon={ClipboardList} tone="blue" label="Programs Reporting" value={`${c.reporting} / ${c.programCount}`} note="with an approved report" />
      <Tile icon={UserMinus} tone="red" label="Total Dropouts" value={num(c.dropouts)} note="selected period" />
      <Tile icon={Award} tone="orange" label="Achievements" value={num(c.achievements.length)} note="approved names" />
    </TileGrid>
  );
}

function AchievementTable({ rows, showSchool = true }) {
  if (rows.length === 0) return <Empty>No approved achievements for this period yet.</Empty>;
  const sorted = [...rows].sort((a, b) => String(a.school?.code).localeCompare(String(b.school?.code))
    || String(a.module?.name).localeCompare(String(b.module?.name))
    || String(a.recipient_name).localeCompare(String(b.recipient_name)));
  return (
    <div className="ap-table-wrap">
      <table className="ap-table">
        <thead>
          <tr>{["Name", ...(showSchool ? ["School"] : []), "Achievement", "Details"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.id}>
              <td className="py-3 px-4 strong">{r.recipient_name}</td>
              {showSchool && <td className="py-3 px-4">{r.school?.code ?? "—"}</td>}
              <td className="py-3 px-4">{r.module?.name ?? "—"}</td>
              <td className="py-3 px-4">{achievementDetails(r, cellValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Print the whole college report, or present it full screen in a meeting.
export default function PresidentPrint() {
  const academic = useAcademic();
  const { schools, programs, periods, modules, inYear } = academic;
  const data = usePresidentData();
  const [scope, setScope] = useState("all");
  const [presenting, setPresenting] = useState(false);

  const label = selectionLabel(academic);
  const c = collegeSummary(data, { schools, programs, periods, inYear });
  const included = scope === "all" ? schools : schools.filter((s) => String(s.id) === scope);
  const departments = included.map((s) => ({ school: s, summary: departmentSummary(data, s.id, { programs, modules, inYear }) }));

  const scopeOptions = [{ value: "all", label: "Whole college" }, ...schools.map((s) => ({ value: String(s.id), label: s.code }))];

  // The same content as the printed report, one topic per slide.
  const slides = [
    {
      title: "Academic Performance Report",
      subtitle: label,
      content: (
        <div className="ap-present-cover">
          <p className="ap-eyebrow">City College of Tagaytay</p>
          <h2>Academic Performance Report</h2>
          <p>{label}</p>
          <p className="ap-hint">{scope === "all" ? "All schools" : included[0]?.name} · based on fully approved reports · {formatDate(new Date())}</p>
        </div>
      ),
    },
    ...(scope === "all" ? [
      { title: "College at a Glance", subtitle: label, content: <Card><CollegeTiles c={c} /></Card> },
      {
        title: "Students per School", subtitle: `${num(c.totalEnrolled)} enrollees · ${label}`,
        content: <Card>{c.totalEnrolled ? <PieChart rows={c.bySchool} size={320} title="Students per school" /> : <Empty>No approved enrollment reports for this period yet.</Empty>}</Card>,
      },
      {
        title: "Enrollment by Year Level", subtitle: label,
        content: <Card>{c.totalEnrolled ? <GroupedBars rows={c.byYear} series={schools.map((s) => s.code)} /> : <Empty>No approved enrollment reports for this period yet.</Empty>}</Card>,
      },
      { title: "Faculty", subtitle: `${num(c.faculty.total)} approved faculty records · ${label}`, content: <Card><FacultyTiles faculty={c.faculty} /></Card> },
      { title: "Class Monitoring", subtitle: label, content: <ClassMonitoringAnalytics logs={c.logs} schools={schools} /> },
      { title: "Departmental Achievements", subtitle: `${num(c.achievements.length)} approved names · ${label}`, content: <Card><AchievementTable rows={c.achievements} /></Card> },
    ] : []),
    ...departments.map(({ school, summary }) => ({
      title: school.name, subtitle: `${school.code} · ${label}`, content: <DepartmentReport summary={summary} />,
    })),
  ];

  return (
    <>
      <PageHeader eyebrow="College President Dashboard" title="Print & Present"
        subtitle="Print the approved data, or show it full screen in a meeting. Pick the period with the year selector."
        right={(
          <>
            <Button icon={Presentation} onClick={() => setPresenting(true)} disabled={data.loading}>Start Presentation</Button>
            <Button variant="ghost" icon={Printer} onClick={printPage} disabled={data.loading}>Print Report</Button>
          </>
        )} />

      <div className="ap-toolbar">
        <Pills label="Include" options={scopeOptions} value={scope} onChange={setScope} />
      </div>
      <div className="no-print">
        <Notice kind="info">
          Presentation keys: <strong>→</strong> next slide, <strong>←</strong> previous, <strong>Esc</strong> to exit.
          When printing, choose <strong>Save as PDF</strong> as the printer to keep a copy.
        </Notice>
      </div>

      {data.loading ? <Card><Loading /></Card> : (
        <>
          <div className="ap-print-head">
            <p className="ap-eyebrow">City College of Tagaytay · Academic Performance Report</p>
            <h1 className="ap-title">{scope === "all" ? "College Report" : included[0]?.name}</h1>
            <p className="ap-subtitle">{label} · based on fully approved reports · printed {formatDate(new Date())}</p>
          </div>

          {scope === "all" && (
            <>
              <Card><SectionTitle icon={Users} tone="lavender" title="College at a Glance" /><CollegeTiles c={c} /></Card>
              <Card>
                <SectionTitle icon={PieIcon} tone="lavender" title="Students per School" subtitle={`${num(c.totalEnrolled)} enrollees in total.`} />
                {c.totalEnrolled ? <PieChart rows={c.bySchool} title="Students per school" /> : <Empty>No approved enrollment reports for this period yet.</Empty>}
              </Card>
              <Card>
                <SectionTitle icon={Users} tone="blue" title="Enrollment by Year Level" />
                {c.totalEnrolled ? <GroupedBars rows={c.byYear} series={schools.map((s) => s.code)} /> : <Empty>No approved enrollment reports for this period yet.</Empty>}
              </Card>
              <Card><SectionTitle icon={Briefcase} tone="green" title="Faculty" subtitle={`${num(c.faculty.total)} approved faculty records`} /><FacultyTiles faculty={c.faculty} /></Card>
              <ClassMonitoringAnalytics logs={c.logs} schools={schools} />
              <Card><SectionTitle icon={Award} tone="orange" title="Departmental Achievements" /><AchievementTable rows={c.achievements} /></Card>
            </>
          )}

          {departments.map(({ school, summary }, i) => (
            // Each department starts on a new printed page (except when it is the only one).
            <section key={school.id} className={`ap-print-section${scope === "all" || i > 0 ? " page-break" : ""}`}>
              <div className="ap-dept-head">
                <p className="ap-eyebrow">{school.code}</p>
                <h2 className="ap-title" style={{ fontSize: "1.5rem" }}>{school.name}</h2>
              </div>
              <DepartmentReport summary={summary} />
            </section>
          ))}
        </>
      )}

      {presenting && <PresentationMode slides={slides} onClose={() => setPresenting(false)} />}
    </>
  );
}