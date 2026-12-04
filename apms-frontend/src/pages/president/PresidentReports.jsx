import { useState } from "react";
import { Printer } from "lucide-react";
import { useAcademic } from "../../context/AcademicContext";
import { departmentSummary, usePresidentData } from "../../lib/presidentData";
import { printPage } from "../../lib/print";
import DepartmentReport from "../../components/DepartmentReport";
import FormalReport from "../../components/FormalReport";
import { Button, Card, Loading, PageHeader, Pills } from "../../components/ui";

// One department (school) at a time: enrollment, retention, faculty, achievements, class monitoring.
// "Print this department" prints the formal department report, not the screen.
export default function PresidentReports() {
  const academic = useAcademic();
  const { schools, programs, modules, inYear, inPrevious, hasPrevious } = academic;
  const data = usePresidentData();
  const [picked, setPicked] = useState(null);
  const schoolId = picked ?? schools[0]?.id ?? null;
  const school = schools.find((s) => s.id === schoolId) ?? null;
  const summary = departmentSummary(data, schoolId, { programs, modules, inYear });
  const previousLogs = hasPrevious ? data.logs.filter((l) => inPrevious(l) && l.school_id === schoolId) : null;

  return (
    <>
      <PageHeader eyebrow="College President Dashboard" title="Reports per Department"
        subtitle="Approved data for each school, ready for review."
        right={<Button variant="ghost" icon={Printer} onClick={printPage} disabled={!school || data.loading}>Print this department</Button>} />

      <div className="ap-toolbar">
        <Pills label="Department" value={schoolId} onChange={setPicked}
          options={schools.map((s) => ({ value: s.id, label: s.code }))} />
      </div>
      {school && <p className="ap-subtitle no-print">{school.name}</p>}

      {data.loading ? <Card><Loading /></Card> : (
        <>
          <div className="no-print ap-flow">
            <DepartmentReport summary={summary} previousLogs={previousLogs} />
          </div>
          {school && (
            <div className="print-only">
              <FormalReport data={data} academic={academic} scope={school.id} />
            </div>
          )}
        </>
      )}
    </>
  );
}
