import { useState } from "react";
import { num } from "../lib/format";
import { schoolColor } from "../lib/schoolColors";
import { ColumnChart, CompareBoxes, TrendChart } from "./charts";
import { Empty, Pills } from "./ui";

const GHOST = "#94a3b8";
const total = (row) => row.values.reduce((t, v) => t + Number(v || 0), 0);

/*
 * Students per year level. Two views:
 *  - "Compare": all students per year level now (solid) beside the previous period (faded).
 *  - "By school" / "By program": the current period split by school or program.
 * rows / previousRows: [{ label: "1st Year", values: [n per group] }], groups: ["SCS", …].
 */
export function YearLevelChart({ rows, previousRows = null, groups, groupWord = "school", previousLabel = "previous", what = "Students per year level" }) {
  const canCompare = Array.isArray(previousRows) && previousRows.some((r) => total(r) > 0);
  const [view, setView] = useState("compare");
  const mode = canCompare ? view : "split";
  return (
    <>
      {canCompare && (
        <div className="mb-2">
          <Pills label="View" value={view} onChange={setView}
            options={[{ value: "compare", label: `Compare with ${previousLabel}` }, { value: "split", label: `By ${groupWord}` }]} />
        </div>
      )}
      {mode === "compare" ? (
        <ColumnChart label={`${what}, current and previous`}
          categories={rows.map((r) => r.label)}
          series={[
            { name: `Previous · ${previousLabel}`, color: GHOST, ghost: true, values: previousRows.map(total) },
            { name: "Current", color: "var(--crimson)", values: rows.map(total) },
          ]} />
      ) : (
        <ColumnChart label={`${what} by ${groupWord}`}
          categories={rows.map((r) => r.label)}
          series={groups.map((g, i) => ({ name: g, color: schoolColor(g, i), values: rows.map((r) => r.values[i] ?? 0) }))} />
      )}
    </>
  );
}

// The same two-view chart for any categories (e.g. retention types).
export const SplitCompareChart = YearLevelChart;

// Enrollees over time with the current point highlighted, plus Current / Previous boxes.
export function EnrollmentTrend({ points, emptyText = "No approved enrollment reports yet." }) {
  if (!points.some((p) => p.value > 0)) return <Empty>{emptyText}</Empty>;
  const cur = points.find((p) => p.tag === "Current");
  const prev = points.find((p) => p.tag === "Previous");
  return (
    <div className="ap-chart-row">
      <TrendChart points={points} label="Enrollees over time" />
      <CompareBoxes current={cur?.value ?? 0} currentLabel={cur?.label ?? "Selected period"}
        previous={prev ? prev.value : null} previousLabel={prev?.label ?? ""} format={num} />
    </div>
  );
}
