import { num } from "../lib/format";
import { schoolColor } from "../lib/schoolColors";

const TOP = -Math.PI / 2; // slices start at 12 o'clock

// One ring segment from `start` to `end` (radians), between radius r0 and r1.
function ringPath(cx, cy, r0, r1, start, end) {
  const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  const large = end - start > Math.PI ? 1 : 0;
  return `M ${p(r1, start)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, end)} L ${p(r0, end)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, start)} Z`;
}

// rows: [{ label, name?, value, color? }]. A row labelled with a school code
// (SCS, SED …) gets that school's colour. Drawn as a donut with the total in
// the middle. `previous` (same labels) adds a "vs previous" change per row.
export default function PieChart({ rows, size = 230, title = "Pie chart", previous = null, previousLabel = "previous", centerLabel = "total" }) {
  const values = rows.map((row) => Number(row.value || 0));
  const total = values.reduce((t, v) => t + v, 0);
  if (!total) return null;
  const r = size / 2;
  const toAngle = (amount) => (amount / total) * Math.PI * 2;
  const before = (label) => (previous ? Number(previous.find((p) => p.label === label)?.value ?? 0) : null);

  const slices = rows.map((row, i) => {
    const sumBefore = values.slice(0, i).reduce((t, v) => t + v, 0);
    const start = TOP + toAngle(sumBefore);
    return {
      ...row, value: values[i], color: row.color ?? schoolColor(row.label, i),
      start, end: start + toAngle(values[i]),
    };
  });

  return (
    <div className="ap-pie">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={title}>
        <title>{title}</title>
        {slices.filter((s) => s.value > 0).map((s) => (
          s.value === total
            ? <g key={s.label}><circle cx={r} cy={r} r={r - 1} fill={s.color} /><circle cx={r} cy={r} r={r * 0.58} fill="var(--card)" /></g>
            : <path key={s.label} d={ringPath(r, r, r * 0.58, r - 1, s.start, s.end)} fill={s.color} stroke="var(--card)" strokeWidth="2">
              <title>{`${s.label}: ${num(s.value)}`}</title>
            </path>
        ))}
        <text x={r} y={r - 2} textAnchor="middle" className="ap-pie-total">{num(total)}</text>
        <text x={r} y={r + 18} textAnchor="middle" className="ap-chart-axis">{centerLabel}</text>
      </svg>
      <ul className="ap-pie-legend">
        {slices.map((s) => {
          const b = before(s.label);
          const diff = b === null ? null : s.value - b;
          return (
            <li key={s.label}>
              <i style={{ background: s.color }} />
              <span className="ap-pie-name">
                <strong>{s.label}</strong>{s.name ? <span> · {s.name}</span> : null}
              </span>
              <span className="ap-pie-value">
                {num(s.value)} <span>({((s.value / total) * 100).toFixed(1)}%)</span>
                {diff !== null && (
                  <em className={`ap-pie-diff ${diff > 0 ? "is-good" : diff < 0 ? "is-bad" : ""}`}
                    title={`${previousLabel}: ${num(b)}`}>
                    {diff === 0 ? "● same" : `${diff > 0 ? "▲" : "▼"} ${num(Math.abs(diff))}`}
                  </em>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
