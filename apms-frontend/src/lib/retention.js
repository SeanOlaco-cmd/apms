// Student details recorded with each retention record.

export const STARTED_SEMESTERS = [
  { value: "1st", label: "1st Semester" },
  { value: "2nd", label: "2nd Semester" },
  { value: "Summer", label: "Summer" },
];

export const ADDRESS_AREAS = [
  { value: "inside", label: "Inside Tagaytay" },
  { value: "outside", label: "Outside Tagaytay" },
];

export const SCHOLAR_OPTIONS = [
  { value: "1", label: "Scholar" },
  { value: "0", label: "Non-scholar" },
];

// School years a student may have started in: this year back ten years.
export function startedYearOptions() {
  const now = new Date();
  const current = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return Array.from({ length: 11 }, (_, i) => {
    const y = current - i;
    return { value: `${y}-${y + 1}`, label: `${y}–${y + 1}` };
  });
}

// 1.00 (highest) to 5.00, up to two decimals.
export const GWA_PATTERN = /^[1-5](\.\d{1,2})?$/;
export const gwaOk = (v) => v === "" || (GWA_PATTERN.test(v) && Number(v) <= 5);

// (units taken / total units) x 100, one decimal.
export function curriculumPercent(taken, total) {
  const t = Number(taken), all = Number(total);
  if (taken === "" || taken == null || !all) return null;
  return Math.round((t / all) * 1000) / 10;
}

const semShort = (s) => (s === "Summer" ? "Summer" : `${s} Sem`);

// "Started 2023–2024 1st Sem · Outside Tagaytay · 20 yrs old · 56.3% done · Scholar · GWA 1.75"
export function profileText(r) {
  if (!r?.started_school_year && r?.age == null) return "—";
  const parts = [];
  if (r.started_school_year) parts.push(`Started ${r.started_school_year.replace("-", "–")} ${semShort(r.started_semester)}`);
  if (r.address_area) parts.push(r.address_area === "inside" ? "Inside Tagaytay" : "Outside Tagaytay");
  if (r.age != null) parts.push(`${r.age} yrs old`);
  if (r.curriculum_percent != null) parts.push(`${r.curriculum_percent}% of curriculum`);
  if (r.is_scholar != null) parts.push(r.is_scholar ? "Scholar" : "Non-scholar");
  if (r.gwa != null) parts.push(`GWA ${Number(r.gwa).toFixed(2)}`);
  return parts.join(" · ");
}

// Totals and averages (same as the server's summary), for the Dean's pages.
export function profileOf(records = []) {
  const avg = (values) => (values.length ? Math.round((values.reduce((t, v) => t + Number(v), 0) / values.length) * 100) / 100 : null);
  const has = (key) => records.map((r) => r[key]).filter((v) => v !== null && v !== undefined);
  return {
    count: records.length,
    inside_tagaytay: records.filter((r) => r.address_area === "inside").length,
    outside_tagaytay: records.filter((r) => r.address_area === "outside").length,
    scholars: records.filter((r) => r.is_scholar === true).length,
    non_scholars: records.filter((r) => r.is_scholar === false).length,
    average_age: avg(has("age")),
    average_gwa: avg(has("gwa")),
    average_curriculum: avg(has("curriculum_percent")),
  };
}