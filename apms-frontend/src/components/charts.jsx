import { useId } from "react";

/*
 * APMS charts, drawn as plain SVG (no extra library), in the theme's colours.
 *  - ColumnChart: grouped columns with an axis and gridlines; can highlight
 *    categories (the current period) and show a "previous" series beside it.
 *  - TrendChart:  line + area over time; the current point is highlighted and
 *    the previous one is marked, so the two can be compared at a glance.
 *  - Gauge:       a half-circle meter for a percentage, with the previous value marked.
 *  - StackBar:    one 100% bar split into parts (e.g. class outcomes).
 */

const W = 640;
const fmt = (n) => Number(n ?? 0).toLocaleString("en-US", { maximumFractionDigits: 1 });

// A round top value for the axis (e.g. 4,900 -> 5,000) and 4 even steps.
function niceScale(max) {
  if (max <= 0) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const clean = step < 1 && max > 4 ? 1 : step;
  return { top: clean * 4, ticks: [0, 1, 2, 3, 4].map((i) => +(clean * i).toFixed(4)) };
}

// Splits "2026–2027 · 2nd Sem" or "Bachelor of …" into at most 2 short lines.
function lines(label, max = 14) {
  const text = String(label);
  if (text.length <= max) return [text];
  const parts = text.includes(" · ") ? text.split(" · ") : text.split(" ");
  const out = [""];
  parts.forEach((p) => {
    const joiner = text.includes(" · ") ? " · " : " ";
    const cur = out[out.length - 1];
    if (!cur) out[out.length - 1] = p;
    else if ((cur + joiner + p).length <= max || out.length === 2) out[out.length - 1] = cur + joiner + p;
    else out.push(p);
  });
  return out.slice(0, 2).map((l) => (l.length > max + 6 ? `${l.slice(0, max + 4)}…` : l));
}

export function Legend({ items }) {
  return (
    <div className="ap-legend">
      {items.map((it) => (
        <span key={it.name}>
          <i style={it.ghost ? { background: "transparent", border: `2px solid ${it.color}` } : { background: it.color }} />
          {it.name}
        </span>
      ))}
    </div>
  );
}

function Axis({ ticks, top, x0, x1, y, format }) {
  return ticks.map((t) => (
    <g key={t}>
      <line x1={x0} x2={x1} y1={y(t)} y2={y(t)} className="ap-chart-grid" />
      <text x={x0 - 8} y={y(t) + 4} textAnchor="end" className="ap-chart-axis">{format(t)}</text>
    </g>
  ));
}

/*
 * categories: ["1st Year", …]
 * series: [{ name, color, values: [..], ghost? }]  — color may be a function (categoryIndex) => colour.
 *         A `ghost` series (e.g. the previous period) is drawn faded with an outline.
 * highlight: category indexes to emphasise; tags: { [index]: "Current" }.
 */
export function ColumnChart({ categories, series, height = 270, highlight = [], tags = {}, format = fmt, label = "Column chart", legend = true }) {
  const left = 52; const right = 10; const topPad = 30; const bottom = 44;
  const plotW = W - left - right; const plotH = height - topPad - bottom;
  const max = Math.max(0, ...series.flatMap((s) => s.values.map(Number)));
  const { top, ticks } = niceScale(max);
  const y = (v) => topPad + plotH - (Number(v) / top) * plotH;
  const gw = plotW / Math.max(1, categories.length);
  const bw = Math.min(46, (gw * 0.72) / Math.max(1, series.length));
  const groupStart = (i) => left + gw * i + (gw - bw * series.length) / 2;
  const colorOf = (s, i) => (typeof s.color === "function" ? s.color(i) : s.color);
  const showValues = bw >= 13;

  return (
    <figure className="ap-chart">
      {legend && series.length > 1 && <Legend items={series.map((s) => ({ name: s.name, color: colorOf(s, 0), ghost: s.ghost }))} />}
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} className="ap-chart-svg">
        <title>{label}</title>
        {highlight.map((i) => (
          <rect key={`hl${i}`} x={left + gw * i + 3} y={topPad - 22} width={gw - 6} height={plotH + 22} rx="10" className="ap-chart-band" />
        ))}
        <Axis ticks={ticks} top={top} x0={left} x1={W - right} y={y} format={format} />
        {categories.map((c, i) => (
          <g key={c}>
            {series.map((s, k) => {
              const v = Number(s.values[i] ?? 0);
              const x = groupStart(i) + k * bw;
              const h = Math.max(v > 0 ? 2 : 0, (v / top) * plotH);
              const color = colorOf(s, i);
              return (
                <g key={s.name}>
                  <rect x={x + 1.5} y={topPad + plotH - h} width={Math.max(2, bw - 3)} height={h} rx="4"
                    fill={color} fillOpacity={s.ghost ? 0.22 : 1} stroke={s.ghost ? color : "none"} strokeWidth={s.ghost ? 1.5 : 0}
                    strokeDasharray={s.ghost ? "4 3" : undefined}>
                    <title>{`${c} · ${s.name}: ${format(v)}`}</title>
                  </rect>
                  {showValues && (
                    <text x={x + bw / 2} y={topPad + plotH - h - 5} textAnchor="middle"
                      className={s.ghost ? "ap-chart-val is-muted" : "ap-chart-val"}>{format(v)}</text>
                  )}
                </g>
              );
            })}
            {tags[i] && (
              <text x={left + gw * i + gw / 2} y={topPad - 10} textAnchor="middle" className="ap-chart-tag">{tags[i]}</text>
            )}
            {lines(c, Math.max(8, Math.floor(gw / 7))).map((ln, j) => (
              <text key={j} x={left + gw * i + gw / 2} y={height - bottom + 18 + j * 13} textAnchor="middle"
                className={highlight.includes(i) ? "ap-chart-x is-on" : "ap-chart-x"}>{ln}</text>
            ))}
          </g>
        ))}
      </svg>
    </figure>
  );
}

/*
 * points: [{ label, value, tag? }] oldest first. tag "Current" or "Previous" marks the
 * points being compared; the current one is drawn large with its value.
 */
export function TrendChart({ points, height = 250, color = "var(--crimson)", format = fmt, label = "Trend chart" }) {
  const gid = useId().replace(/:/g, "");
  const left = 56; const right = 26; const topPad = 48; const bottom = 44;
  const plotW = W - left - right; const plotH = height - topPad - bottom;
  const max = Math.max(0, ...points.map((p) => Number(p.value)));
  const { top, ticks } = niceScale(max);
  const y = (v) => topPad + plotH - (Number(v) / top) * plotH;
  const step = points.length > 1 ? plotW / (points.length - 1) : 0;
  const x = (i) => (points.length > 1 ? left + i * step : left + plotW / 2);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = points.length > 1 ? `${path} L${x(points.length - 1)},${topPad + plotH} L${x(0)},${topPad + plotH} Z` : "";
  const every = Math.ceil(points.length / 8);

  return (
    <figure className="ap-chart">
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} className="ap-chart-svg">
        <title>{label}</title>
        <defs>
          <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <Axis ticks={ticks} top={top} x0={left} x1={W - right} y={y} format={format} />
        {area && <path d={area} fill={`url(#g${gid})`} />}
        {points.length > 1 && <path d={path} fill="none" stroke={color} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />}
        {points.map((p, i) => {
          const cur = p.tag === "Current";
          const prev = p.tag === "Previous";
          // Labels at the two ends lean inward so they don't run into the axis or off the chart.
          const edge = points.length > 1 && i === 0 ? "start" : points.length > 1 && i === points.length - 1 ? "end" : "middle";
          const lx = x(i) + (edge === "start" ? -6 : edge === "end" ? 6 : 0);
          const labelY = y(p.value) - (cur ? 16 : 11);
          const tagY = Math.min(topPad - 14, labelY - 16);
          return (
            <g key={`${p.label}${i}`}>
              {cur && <line x1={x(i)} x2={x(i)} y1={topPad - 8} y2={topPad + plotH} className="ap-chart-cursor" />}
              <circle cx={x(i)} cy={y(p.value)} r={cur ? 8 : prev ? 6 : 4}
                fill={cur ? color : "var(--card)"} stroke={color} strokeWidth={cur ? 3 : 2.2}
                strokeDasharray={prev ? "3 2" : undefined}>
                <title>{`${p.label}: ${format(p.value)}`}</title>
              </circle>
              {cur && <circle cx={x(i)} cy={y(p.value)} r="14" fill={color} fillOpacity="0.14" />}
              {(cur || prev || points.length <= 10) && (
                <text x={lx} y={labelY} textAnchor={edge}
                  className={cur ? "ap-chart-val is-strong" : "ap-chart-val"}>{format(p.value)}</text>
              )}
              {p.tag && (
                <text x={lx} y={tagY} textAnchor={edge} className={cur ? "ap-chart-tag" : "ap-chart-tag is-muted"}>{p.tag}</text>
              )}
              {(i % every === 0 || p.tag || i === points.length - 1) && lines(p.label, 12).map((ln, j) => (
                <text key={j} x={lx} y={height - bottom + 18 + j * 13} textAnchor={edge}
                  className={cur ? "ap-chart-x is-on" : "ap-chart-x"}>{ln}</text>
              ))}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

// A half-circle meter: value 0–100. `previous` is marked with a small notch.
export function Gauge({ value, previous = null, label, color, size = 220 }) {
  const v = Math.max(0, Math.min(100, Number(value ?? 0)));
  const tone = color ?? (v >= 90 ? "#1f9d61" : v >= 75 ? "#d18a12" : "#c0262d");
  const r = 80; const cx = 100; const cy = 96;
  const pt = (pctVal, rad = r) => {
    const a = Math.PI * (1 - pctVal / 100);
    return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)];
  };
  const arc = (to) => {
    const [x, y] = pt(to);
    return `M${cx - r},${cy} A${r},${r} 0 0 1 ${x.toFixed(2)},${y.toFixed(2)}`;
  };
  const p = previous === null ? null : Math.max(0, Math.min(100, Number(previous)));
  return (
    <figure className="ap-gauge" style={{ maxWidth: size }}>
      <svg viewBox="0 0 200 118" role="img" aria-label={`${label}: ${v}%`}>
        <title>{`${label}: ${v}%`}</title>
        <path d={arc(100)} fill="none" stroke="var(--line)" strokeWidth="16" strokeLinecap="round" />
        {v > 0 && <path d={arc(v)} fill="none" stroke={tone} strokeWidth="16" strokeLinecap="round" />}
        {p !== null && (() => {
          const [x1, y1] = pt(p, r - 13); const [x2, y2] = pt(p, r + 13);
          return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink-2)" strokeWidth="2.5" strokeDasharray="3 2"><title>{`Previous: ${p}%`}</title></line>;
        })()}
        <text x={cx} y={cy - 12} textAnchor="middle" className="ap-gauge-value">{fmt(v)}%</text>
        <text x={cx} y={cy + 12} textAnchor="middle" className="ap-chart-axis">{label}</text>
      </svg>
      {p !== null && <figcaption className="ap-hint">Dashed mark: previous ({fmt(p)}%)</figcaption>}
    </figure>
  );
}

// parts: [{ name, value, color }] -> one bar split by share, with a legend underneath.
export function StackBar({ parts, label = "Breakdown" }) {
  const total = parts.reduce((t, p) => t + Number(p.value ?? 0), 0);
  return (
    <div className="ap-stack" aria-label={label}>
      <div className="ap-stack-bar">
        {parts.filter((p) => Number(p.value) > 0).map((p) => (
          <span key={p.name} style={{ width: `${(Number(p.value) / (total || 1)) * 100}%`, background: p.color }}
            title={`${p.name}: ${fmt(p.value)}`} />
        ))}
        {total === 0 && <span style={{ width: "100%", background: "var(--line)" }} />}
      </div>
      <div className="ap-legend" style={{ marginTop: "0.6rem", marginBottom: 0 }}>
        {parts.map((p) => (
          <span key={p.name}><i style={{ background: p.color }} />{p.name} · <b>{fmt(p.value)}</b>
            {total ? ` (${Math.round((Number(p.value) / total) * 100)}%)` : ""}</span>
        ))}
      </div>
    </div>
  );
}

// The two boxes beside a chart: this selection, and the one before it.
export function CompareBoxes({ current, previous, currentLabel, previousLabel, format = fmt, invert = false, unit = "" }) {
  const has = previous !== null && previous !== undefined;
  const diff = has ? Number(current) - Number(previous) : 0;
  const pctChange = has && Number(previous) ? (diff / Number(previous)) * 100 : null;
  const good = invert ? diff < 0 : diff > 0;
  return (
    <div className="ap-compare">
      <div className="ap-compare-box is-current">
        <p className="ap-compare-label">Current</p>
        <p className="ap-compare-value">{format(current)}{unit}</p>
        <p className="ap-compare-sub">{currentLabel}</p>
      </div>
      <div className="ap-compare-box">
        <p className="ap-compare-label">Previous</p>
        <p className="ap-compare-value">{has ? `${format(previous)}${unit}` : "—"}</p>
        <p className="ap-compare-sub">{has ? previousLabel : "No earlier data"}</p>
      </div>
      {has && (
        <p className={`ap-delta ${diff === 0 ? "is-flat" : good ? "is-good" : "is-bad"}`} style={{ marginTop: 0 }}>
          {diff === 0 ? "● No change" : `${diff > 0 ? "▲" : "▼"} ${format(Math.abs(diff))}${unit}`}
          {pctChange !== null && diff !== 0 && !unit ? ` (${Math.abs(pctChange).toFixed(Math.abs(pctChange) < 10 ? 1 : 0)}%)` : ""}
        </p>
      )}
    </div>
  );
}
