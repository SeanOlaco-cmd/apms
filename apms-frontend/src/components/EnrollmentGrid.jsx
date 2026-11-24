import { ENROLLMENT_YEARS, yearLabel } from "../lib/academic";
import { num } from "../lib/format";
import { NumberInput } from "./ui";

const n = (v) => Number(v || 0);
export const GRID = ENROLLMENT_YEARS.flatMap((y) => [`y${y}_new`, `y${y}_old`]);
export const gridTotals = (values) => {
  const newTotal = ENROLLMENT_YEARS.reduce((s, y) => s + n(values[`y${y}_new`]), 0);
  const oldTotal = ENROLLMENT_YEARS.reduce((s, y) => s + n(values[`y${y}_old`]), 0);
  return { newTotal, oldTotal, total: newTotal + oldTotal };
};

// New and old students per year level. The total is tallied automatically.
// With onChange it is a form; without it, plain text (view only).
export default function EnrollmentGrid({ values, onChange }) {
  const { newTotal, oldTotal, total } = gridTotals(values);
  const editable = typeof onChange === "function";
  const cell = (key, label) => (editable
    ? <NumberInput value={values[key]} onChange={(v) => onChange(key, v)} aria-label={label} />
    : <span>{num(values[key])}</span>);

  return (
    <div>
      <div className="ap-table-wrap">
        <table className="ap-table">
          <thead>
            <tr>
              <th className="py-3 px-4">Year level</th>
              <th className="py-3 px-4">New students</th>
              <th className="py-3 px-4">Old students</th>
              <th className="py-3 px-4">Total</th>
            </tr>
          </thead>
          <tbody>
            {ENROLLMENT_YEARS.map((y) => (
              <tr key={y}>
                <td className="py-2 px-4 strong">{yearLabel(y)}</td>
                <td className="py-2 px-4">{cell(`y${y}_new`, `${yearLabel(y)} new students`)}</td>
                <td className="py-2 px-4">{cell(`y${y}_old`, `${yearLabel(y)} old students`)}</td>
                <td className="py-2 px-4 strong">{num(n(values[`y${y}_new`]) + n(values[`y${y}_old`]))}</td>
              </tr>
            ))}
            <tr>
              <td className="py-3 px-4 strong" colSpan={3}>Total Students</td>
              <td className="py-3 px-4 strong">{num(total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 mt-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))" }}>
        <div className="ap-tile ap-tile-sm">
          <span className="ap-tile-label">Total New Students</span>
          <p className="ap-readonly-value">{num(newTotal)}</p>
        </div>
        <div className="ap-tile ap-tile-sm">
          <span className="ap-tile-label">Total Old Students</span>
          <p className="ap-readonly-value">{num(oldTotal)}</p>
        </div>
      </div>
    </div>
  );
}