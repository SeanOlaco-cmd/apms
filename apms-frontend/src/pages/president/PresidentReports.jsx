import { useState } from "react";
import { Printer } from "lucide-react";
import { useAcademic } from "../../context/AcademicContext";
import { formatDate } from "../../lib/format";
import { departmentSummary, selectionLabel, usePresidentData } from "../../lib/presidentData";
import { printPage } from "../../lib/print";
import DepartmentReport from "../../components/DepartmentReport";
import { Button, Card, Loading, PageHeader, Pills } from "../../components/ui";

// One department (school) at a time: enrollment, retention, faculty, achievements, class monitoring.
export default function PresidentReports() {
  const academic = useAcademic();
  const { schools, programs, modules, inYear } = academic;
  const data = usePresidentData();
  const [picked, setPicked] = useState(null);
  const schoolId = picked ?? schools[0]?.id ?? null;
  const school = schools.find((s) => s.id === schoolId) ?? null;
  const summary = departmentSummary(data, schoolId, { programs, modules, inYear });

  return (
    <>
      <PageHeader eyebrow="College President Dashboard" title="Reports per Department"
        subtitle="Approved data for each school, ready for review."
        right={<Button variant="ghost" icon={Printer} onClick={printPage} disabled={!school}>Print this department</Button>} />

      <div className="print-only ap-print-head">
        <p className="ap-eyebrow">City College of Tagaytay · Academic Performance Report</p>
        <h1 className="ap-title">{school?.name ?? ""}</h1>
        <p className="ap-subtitle">{selectionLabel(academic)} · Printed {formatDate(new Date())}</p>
      </div>

      <div className="ap-toolbar">
        <Pills label="Department" value={schoolId} onChange={setPicked}
          options={schools.map((s) => ({ value: s.id, label: s.code }))} />
      </div>
      {school && <p className="ap-subtitle no-print">{school.name}</p>}

      {data.loading ? <Card><Loading /></Card> : <DepartmentReport summary={summary} />}
    </>
  );
}