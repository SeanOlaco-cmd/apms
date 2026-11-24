import { useMemo, useState } from "react";
import { BarChart3, Ban, CheckCircle2, Clock, UserX } from "lucide-react";
import { programChip } from "../lib/academic";
import { num } from "../lib/format";
import { Card, Empty, Pills, SearchBox, SectionTitle, Tile, TileGrid } from "./ui";

const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
const rateTone = (rate) => (rate >= 90 ? "#1f9d61" : rate >= 75 ? "#d18a12" : "#c0262d");

// Compares how often each instructor holds class as scheduled.
// `logs` are class monitoring entries already limited to the academic year.
export default function ClassMonitoringAnalytics({ logs, schools = [], showSchoolFilter = true, title = "Class Monitoring Analytics" }) {
  const [schoolId, setSchoolId] = useState("all");
  const [query, setQuery] = useState("");

  const inScope = logs.filter((l) => schoolId === "all" || String(l.school_id) === schoolId);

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

  const totals = inScope.reduce((t, l) => {
    t[l.verdict] = (t[l.verdict] ?? 0) + 1;
    if (l.verdict === "early_dismissal") t.minutes += Number(l.minutes_early || 0);
    return t;
  }, { minutes: 0 });

  const needle = query.trim().toLowerCase();
  const rows = instructors.filter((r) => !needle || r.name.toLowerCase().includes(needle));
  const schoolOptions = [
    { value: "all", label: "All schools" },
    ...schools.filter((s) => logs.some((l) => l.school_id === s.id)).map((s) => ({ value: String(s.id), label: s.code })),
  ];

  return (
    <Card>
      <SectionTitle icon={BarChart3} tone="blue" title={title}
        subtitle="How often each instructor holds class as scheduled. Lowest compliance is listed first." />

      {logs.length === 0 ? <Empty>No class monitoring entries for this academic year yet.</Empty> : (
        <>
          <TileGrid min="10rem">
            <Tile icon={CheckCircle2} tone="green" label="Held as scheduled" value={`${pct(totals.complied ?? 0, inScope.length)}%`}
              note={`${num(totals.complied ?? 0)} of ${num(inScope.length)} classes`} />
            <Tile icon={Ban} tone="red" label="Cancelled" value={num(totals.cancelled_by_instructor ?? 0)} note="by the instructor" />
            <Tile icon={Clock} tone="orange" label="Early dismissals" value={num(totals.early_dismissal ?? 0)} note={`${num(totals.minutes)} minutes lost`} />
            <Tile icon={UserX} tone="lavender" label="Unavailable" value={num(totals.instructor_unavailable ?? 0)} note="instructor absent" />
          </TileGrid>

          <div className="ap-toolbar mt-4">
            <SearchBox value={query} onChange={setQuery} placeholder="Search an instructor…" />
            {showSchoolFilter && schoolOptions.length > 2 && (
              <Pills label="School" options={schoolOptions} value={schoolId} onChange={setSchoolId} />
            )}
          </div>

          {rows.length === 0 ? <Empty>No instructors match this search.</Empty> : (
            <div className="ap-table-wrap mt-3">
              <table className="ap-table">
                <thead>
                  <tr>
                    {["Instructor", "Program", "Monitored", "Held", "Cancelled", "Early (min)", "Unavailable", "Compliance"].map((h) => (
                      <th key={h} className="py-3 px-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td className="py-3 px-4 strong">{r.name}</td>
                      <td className="py-3 px-4">{[r.school?.code, r.program ? programChip(r.program) : null].filter(Boolean).join(" · ") || "—"}</td>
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