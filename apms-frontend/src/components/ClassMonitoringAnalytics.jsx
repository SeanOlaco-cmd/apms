import { useMemo, useState } from "react";
import { BarChart3, Ban, CheckCircle2, Clock, UserX } from "lucide-react";
import { useAcademic } from "../context/AcademicContext";
import { programName } from "../lib/academic";
import { num } from "../lib/format";
import { SCHOOL_COLORS } from "../lib/schoolColors";
import { ColumnChart, Gauge, StackBar } from "./charts";
import { Card, Empty, PagerNav, Pills, SearchBox, SectionTitle, Tile, TileGrid, usePager } from "./ui";

const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
const rateTone = (rate) => (rate >= 90 ? "#1f9d61" : rate >= 75 ? "#d18a12" : "#c0262d");

function tally(list) {
  return list.reduce((t, l) => {
    t.total += 1;
    t[l.verdict] = (t[l.verdict] ?? 0) + 1;
    if (l.verdict === "early_dismissal") t.minutes += Number(l.minutes_early || 0);
    return t;
  }, { total: 0, minutes: 0 });
}

// Compares how often each instructor holds class as scheduled.
// `logs` are entries in the selected period; `previousLogs` the period before it (for comparison).
export default function ClassMonitoringAnalytics({
  logs, previousLogs = null, schools = [], showSchoolFilter = true, title = "Class Monitoring Analytics",
}) {
  const academic = useAcademic();
  const before = previousLogs ?? [];
  const previousLabel = academic?.previousLabel || "previous";
  const [schoolId, setSchoolId] = useState("all");
  const [query, setQuery] = useState("");

  const scoped = (list) => list.filter((l) => schoolId === "all" || String(l.school_id) === schoolId);
  const inScope = scoped(logs);
  const prevScope = scoped(before);
  const hasPrev = previousLogs !== null && prevScope.length > 0;

  const instructors = useMemo(() => {
    const map = new Map();
    inScope.forEach((l) => {
      const key = `${l.instructor_name.toLowerCase()}|${l.program_id}`;
      const row = map.get(key) ?? {
        key, name: l.instructor_name, program: l.program, school: l.school,
        total: 0, complied: 0, cancelled: 0, early: 0, minutes: 0, unavailable: 0,
      };
      row.total += 1;
      if (l.verdict === "complied") row.complied += 1;
      if (l.verdict === "cancelled_by_instructor") row.cancelled += 1;
      if (l.verdict === "early_dismissal") { row.early += 1; row.minutes += Number(l.minutes_early || 0); }
      if (l.verdict === "instructor_unavailable") row.unavailable += 1;
      map.set(key, row);
    });
    // Lowest compliance first, so the instructors who need attention are on top.
    return [...map.values()]
      .map((r) => ({ ...r, rate: pct(r.complied, r.total) }))
      .sort((a, b) => a.rate - b.rate || b.total - a.total || a.name.localeCompare(b.name));
  }, [inScope]);

  const now = tally(inScope);
  const prev = tally(prevScope);
  const rate = pct(now.complied ?? 0, now.total);
  const prevRate = hasPrev ? pct(prev.complied ?? 0, prev.total) : null;
  const delta = (key, invert = true) => ({ now: now[key] ?? 0, before: hasPrev ? prev[key] ?? 0 : null, invert, label: previousLabel });

  // Compliance per school (or per program inside one school), now vs. before.
  const bySchool = showSchoolFilter && schoolId === "all";
  const groups = bySchool
    ? schools.filter((s) => logs.some((l) => l.school_id === s.id) || before.some((l) => l.school_id === s.id))
      .map((s) => ({ id: s.id, label: s.code, color: SCHOOL_COLORS[s.code] ?? "var(--crimson)", key: "school_id" }))
    : [...new Map([...inScope, ...prevScope].filter((l) => l.program).map((l) => [l.program_id, l.program])).values()]
      .map((p) => ({ id: p.id, label: p.code, color: "var(--crimson)", key: "program_id" }));
  const groupRate = (list, g) => {
    const mine = list.filter((l) => l[g.key] === g.id);
    return pct(mine.filter((l) => l.verdict === "complied").length, mine.length);
  };

  const needle = query.trim().toLowerCase();
  const rows = instructors.filter((r) => !needle || r.name.toLowerCase().includes(needle));
  const pager = usePager(rows, 5, `${schoolId}|${needle}`);
  const schoolOptions = [
    { value: "all", label: "All schools" },
    ...schools.filter((s) => logs.some((l) => l.school_id === s.id)).map((s) => ({ value: String(s.id), label: s.code })),
  ];

  return (
    <Card>
      <SectionTitle icon={BarChart3} tone="blue" title={title}
        subtitle={`How often instructors hold class as scheduled${hasPrev ? `, compared with ${previousLabel}` : ""}.`}
        right={showSchoolFilter && schoolOptions.length > 2
          ? <Pills label="School" options={schoolOptions} value={schoolId} onChange={setSchoolId} /> : null} />

      {logs.length === 0 ? <Empty>No class monitoring entries for this period yet.</Empty> : (
        <>
          <TileGrid min="10rem">
            <Tile icon={CheckCircle2} tone="green" label="Held as scheduled" value={`${rate}%`}
              delta={{ now: rate, before: prevRate, label: previousLabel, suffix: " pts" }}
              note={`${num(now.complied ?? 0)} of ${num(now.total)} classes`} />
            <Tile icon={Ban} tone="red" label="Cancelled" value={num(now.cancelled_by_instructor ?? 0)}
              delta={delta("cancelled_by_instructor")} note="by the instructor" />
            <Tile icon={Clock} tone="orange" label="Early dismissals" value={num(now.early_dismissal ?? 0)}
              delta={delta("early_dismissal")} note={`${num(now.minutes)} minutes lost`} />
            <Tile icon={UserX} tone="lavender" label="Unavailable" value={num(now.instructor_unavailable ?? 0)}
              delta={delta("instructor_unavailable")} note="instructor absent" />
          </TileGrid>

          <div className="ap-gauge-row mt-5">
            <div>
              <p className="ap-section-label" style={{ textAlign: "center" }}>Compliance rate</p>
              <Gauge value={rate} previous={prevRate} label="held as scheduled" />
            </div>
            {groups.length > 0 && (
              <div style={{ minWidth: 0 }}>
                <p className="ap-section-label">Compliance by {bySchool ? "school" : "program"} (%)</p>
                <ColumnChart height={230} label={`Compliance by ${bySchool ? "school" : "program"}`}
                  categories={groups.map((g) => g.label)}
                  format={(v) => `${Math.round(v)}`}
                  series={[
                    ...(hasPrev ? [{ name: `Previous · ${previousLabel}`, color: "#94a3b8", ghost: true, values: groups.map((g) => groupRate(prevScope, g)) }] : []),
                    { name: "Current", color: (i) => groups[i].color, values: groups.map((g) => groupRate(inScope, g)) },
                  ]} />
              </div>
            )}
          </div>

          <div className="mt-4">
            <p className="ap-section-label">Outcome of every monitored class</p>
            <StackBar label="Class outcomes" parts={[
              { name: "Held", value: now.complied ?? 0, color: "#1f9d61" },
              { name: "Early dismissal", value: now.early_dismissal ?? 0, color: "#e08a1e" },
              { name: "Cancelled", value: now.cancelled_by_instructor ?? 0, color: "#d63a46" },
              { name: "Unavailable", value: now.instructor_unavailable ?? 0, color: "#7c6ee6" },
            ]} />
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap mt-5 mb-3">
            <SearchBox value={query} onChange={setQuery} placeholder="Search an instructor…" />
            <PagerNav pager={pager} label="instructors" />
          </div>

          {rows.length === 0 ? <Empty>No instructors match this search.</Empty> : (
            <div className="ap-table-wrap">
              <table className="ap-table">
                <thead>
                  <tr>
                    {["Instructor", "Program", "Monitored", "Held", "Cancelled", "Early (min)", "Unavailable", "Compliance"].map((h) => (
                      <th key={h} className="py-3 px-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pager.rows.map((r) => (
                    <tr key={r.key}>
                      <td className="py-3 px-4 strong">{r.name}</td>
                      <td className="py-3 px-4">{r.program ? programName(r.program) : r.school?.code ?? "—"}</td>
                      <td className="py-3 px-4">{num(r.total)}</td>
                      <td className="py-3 px-4">{num(r.complied)}</td>
                      <td className="py-3 px-4">{num(r.cancelled)}</td>
                      <td className="py-3 px-4">{num(r.early)}{r.minutes ? ` (${num(r.minutes)})` : ""}</td>
                      <td className="py-3 px-4">{num(r.unavailable)}</td>
                      <td className="py-3 px-4" style={{ minWidth: "9rem" }}>
                        <div className="flex items-center gap-2">
                          <div style={{ flex: 1, height: "0.55rem", borderRadius: 999, background: "var(--line)" }}>
                            <div style={{ width: `${r.rate}%`, height: "100%", borderRadius: 999, background: rateTone(r.rate) }} />
                          </div>
                          <span className="strong tabular-nums">{r.rate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
