import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Award, Briefcase, ClipboardList, PieChart as PieIcon, Presentation, UserMinus, Users } from "lucide-react";
import { useAcademic } from "../../context/AcademicContext";
import { num } from "../../lib/format";
import { cellValue } from "../../lib/deptAchievements";
import { achievementDetails, collegeSummary, usePresidentData } from "../../lib/presidentData";
import ClassMonitoringAnalytics from "../../components/ClassMonitoringAnalytics";
import { FacultyTiles } from "../../components/DepartmentReport";
import PieChart from "../../components/PieChart";
import {
  Button, Card, Empty, GroupedBars, Loading, PageHeader, Pills, SearchBox, SectionTitle, SingleBars, Tile, TileGrid,
} from "../../components/ui";

export default function PresidentOverview() {
  const navigate = useNavigate();
  const { schools, programs, periods, inYear } = useAcademic();
  const data = usePresidentData();
  const [moduleId, setModuleId] = useState("all");
  const [query, setQuery] = useState("");

  // The President only works with fully approved data.
  const c = collegeSummary(data, { schools, programs, periods, inYear });
  const loading = data.loading;

  const moduleOptions = [
    { value: "all", label: "All" },
    ...[...new Map(c.achievements.map((r) => [r.module_id, r])).values()].map((r) => ({
      value: String(r.module_id),
      label: `${r.school?.code ? `${r.school.code} · ` : ""}${r.module?.name ?? "Achievement"}`,
    })),
  ];
  const needle = query.trim().toLowerCase();
  const achievementRows = c.achievements
    .filter((r) => moduleId === "all" || String(r.module_id) === moduleId)
    .filter((r) => !needle || (r.recipient_name ?? "").toLowerCase().includes(needle))
    .sort((a, b) => String(a.school?.code).localeCompare(String(b.school?.code))
      || String(a.module?.name).localeCompare(String(b.module?.name))
      || String(a.recipient_name).localeCompare(String(b.recipient_name)));

  return (
    <>
      <PageHeader eyebrow="College President Dashboard" title="College Overview"
        subtitle="Enrollment and retention across the college, based on fully approved reports."
        right={<Button icon={Presentation} onClick={() => navigate("/dashboard/print")}>Print &amp; Present</Button>} />

      <Card>
        {loading ? <Loading /> : (
          <TileGrid min="10rem">
            <Tile icon={Users} tone="lavender" label="Total Enrollees" value={num(c.totalEnrolled)} note="latest approved report per program" />
            <Tile icon={ClipboardList} tone="blue" label="Programs Reporting" value={`${c.reporting} / ${c.programCount}`} note="with an approved report" />
            <Tile icon={UserMinus} tone="red" label="Total Dropouts" value={num(c.dropouts)} note="selected period" />
          </TileGrid>
        )}
      </Card>

      <Card>
        <SectionTitle icon={PieIcon} tone="lavender" title="Students per School"
          subtitle="Share of the college's enrollees in each school (latest approved report per program)." />
        {loading ? <Loading /> : c.totalEnrolled === 0 ? <Empty>No approved enrollment reports for this period yet.</Empty>
          : <PieChart rows={c.bySchool} title="Students per school" />}
      </Card>

      <Card>
        <SectionTitle icon={Briefcase} tone="green" title="Faculty" subtitle={`${num(c.faculty.total)} approved faculty records`} />
        <FacultyTiles faculty={c.faculty} />
      </Card>

      <Card>
        <SectionTitle icon={Users} tone="blue" title="Enrollment by Year Level" subtitle="Students per year level in each school." />
        {loading ? <Loading /> : c.totalEnrolled === 0 ? <Empty>No approved enrollment reports for this period yet.</Empty>
          : <GroupedBars rows={c.byYear} series={schools.map((s) => s.code)} />}
      </Card>

      <Card>
        <SectionTitle icon={Users} tone="orange" title="Enrollment Trend" subtitle="College-wide enrollees per semester (approved reports)." />
        {loading ? <Loading /> : c.trend.length === 0 ? <Empty>No approved enrollment reports yet.</Empty> : <SingleBars rows={c.trend} />}
      </Card>

      <ClassMonitoringAnalytics logs={c.logs} schools={schools} />

      <Card>
        <SectionTitle icon={Award} tone="orange" title="Departmental Achievements"
          subtitle={`Approved achievements and board exam passers · ${num(c.achievements.length)} in the selected period.`} />
        {loading ? <Loading /> : c.achievements.length === 0 ? <Empty>No approved achievements for this period yet.</Empty> : (
          <>
            <div className="ap-toolbar mb-4">
              <SearchBox value={query} onChange={setQuery} placeholder="Search a name…" />
              <Pills label="Achievement" options={moduleOptions} value={moduleId} onChange={setModuleId} />
            </div>
            {achievementRows.length === 0 ? <Empty>No names match this search.</Empty> : (
              <div className="ap-table-wrap">
                <table className="ap-table">
                  <thead>
                    <tr>{["Name", "School", "Achievement", "Details"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {achievementRows.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4 strong">{r.recipient_name}</td>
                        <td className="py-3 px-4">{r.school?.code ?? "—"}</td>
                        <td className="py-3 px-4">{r.module?.name ?? "—"}</td>
                        <td className="py-3 px-4">{achievementDetails(r, cellValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}