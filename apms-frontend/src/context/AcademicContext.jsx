import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import { getUser } from "../lib/session";
import { byTime, periodShort } from "../lib/academic";

const Ctx = createContext(null);


// Loads the reference data every role page needs (academic periods, schools,
// programs, and the departmental-achievement modules) and owns the
// "AY 2026–2027" selector shown on every page.
export function AcademicProvider({ children }) {
  const user = useMemo(() => getUser(), []);
  const [periods, setPeriods] = useState([]);
  const [schools, setSchools] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [modules, setModules] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const calls = [api.get("/academic-periods"), api.get("/schools"), api.get("/programs")];
    if (["dean", "vpaa", "president"].includes(user?.role)) calls.push(api.get("/achievement-modules"));
    Promise.all(calls.map((p) => p.catch(() => ({ data: [] })))).then(([p, s, g, m]) => {
      if (!alive) return;
      setPeriods(p.data); setSchools(s.data); setPrograms(g.data); setModules(m?.data ?? []);
      setReady(true);
    });
    return () => { alive = false; };
  }, [user?.role]);

  const activePeriod = periods.find((p) => p.is_active) || null;
  const years = useMemo(
    () => [...new Set(periods.map((p) => p.school_year))].sort().reverse(),
    [periods]
  );

  // The selector holds either a whole school year ("y:2027-2028") or one
  // semester ("p:12"). It starts on the active semester.
  const [pick, setPick] = useState("");
  useEffect(() => {
    if (pick || !periods.length) return;
    if (activePeriod) setPick(`p:${activePeriod.id}`);
    else if (years[0]) setPick(`y:${years[0]}`);
  }, [periods, pick, activePeriod, years]);

  const pickedPeriod = pick.startsWith("p:") ? periods.find((p) => String(p.id) === pick.slice(2)) ?? null : null;
  const year = pickedPeriod?.school_year ?? (pick.startsWith("y:") ? pick.slice(2) : "");
  const setYear = (y) => setPick(y ? `y:${y}` : "");

  // The selection just before the current one, for "compared with previous" numbers:
  // the semester before the picked semester, or the school year before the picked year.
  const timeline = [...periods].sort(byTime);
  const prevPeriod = pickedPeriod ? timeline[timeline.findIndex((p) => p.id === pickedPeriod.id) - 1] ?? null : null;
  const prevYear = !pickedPeriod && year ? [...years].sort().filter((y) => y < year).pop() ?? null : null;
  const previousLabel = prevPeriod ? periodShort(prevPeriod) : prevYear ? `AY ${prevYear.replace("-", "–")}` : "";
  const hasPrevious = Boolean(prevPeriod || prevYear);
  const inPrevious = (row) => {
    if (prevPeriod) return Number(row?.academic_period_id ?? row?.academic_period?.id) === prevPeriod.id;
    if (prevYear) return (row?.academic_period?.school_year ?? periods.find((p) => p.id === Number(row?.academic_period_id))?.school_year) === prevYear;
    return false;
  };
  // Is this period part of the current selection? (used to highlight it in charts)
  const isPicked = (period) => (pickedPeriod ? period.id === pickedPeriod.id : Boolean(year) && period.school_year === year);
  const isPrevious = (period) => (prevPeriod ? period.id === prevPeriod.id : Boolean(prevYear) && period.school_year === prevYear);

  const value = {
    user, periods, schools, programs, modules, year, setYear, years, activePeriod, ready,
    pick, setPick, pickedPeriod,
    timeline, prevPeriod, prevYear, previousLabel, hasPrevious, inPrevious, isPicked, isPrevious,
    school: schools.find((s) => s.id == user?.school_id) || null,
    program: programs.find((g) => g.id == user?.program_id) || null,
    schoolPrograms: (schoolId) => programs.filter((g) => g.school_id == schoolId && g.is_active !== false),
    // True when a record belongs to the selected school year, or to the selected semester.
    inYear: (row) => {
      if (pickedPeriod) return Number(row?.academic_period_id ?? row?.academic_period?.id) === pickedPeriod.id;
      return !year || (row?.academic_period?.school_year ?? "") === year;
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAcademic = () => useContext(Ctx);