import { num } from "../lib/format";

// Same colours as the bar charts (.s0 … .s5 in design.css).
const COLORS = ["#8b1a3d", "#4aa3b5", "#d4a537", "#6a5acd", "#2f9e6e", "#d9693a", "#7a8b93", "#c0607a"];

function slicePath(cx, cy, r, start, end) {
  const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end), y2 = cy + r * Math.sin(end);
  const large = end - start > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
}

// rows: [{ label, name?, value }]. Shows each slice's share in the legend.
export default function PieChart({ rows, size = 220, title = "Pie chart" }) {
  const total = rows.reduce((t, r) => t + Number(r.value || 0), 0);
  if (!total) return null;
  const r = size / 2;
  let angle = -Math.PI / 2;

  const slices = rows.map((row, i) => {
    const value = Number(row.value || 0);
    const sweep = (value / total) * Math.PI * 2;
    const start = angle;
    angle += sweep;
    return { ...row, value, color: COLORS[i % COLORS.length], start, end: angle };
  });

  return (
    <div className="ap-pie">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={title}>
        {slices.filter((s) => s.value > 0).map((s) => (
          s.value === total
            ? <circle key={s.label} cx={r} cy={r} r={r - 1} fill={s.color} />
            : <path key={s.label} d={slicePath(r, r, r - 1, s.start, s.end)} fill={s.color} stroke="var(--card)" strokeWidth="2" />
        ))}
      </svg>
      <ul className="ap-pie-legend">
        {slices.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} />
            <span className="ap-pie-name">
              <strong>{s.label}</strong>{s.name ? <span> · {s.name}</span> : null}
            </span>
            <span className="ap-pie-value">{num(s.value)} <span>({((s.value / total) * 100).toFixed(1)}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}