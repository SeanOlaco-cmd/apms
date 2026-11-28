// Each school's official colour, used wherever a chart shows schools.
export const SCHOOL_COLORS = {
  SCS: "#2f9e44",  // green
  SAS: "#e03131",  // red
  SHTM: "#f08c00", // orange
  SBM: "#f2c200",  // yellow
  SED: "#1c7ed6",  // blue
  SPES: "#7a1027", // maroon
};

const OTHER = ["#7a8b93", "#6a5acd", "#4aa3b5", "#c0607a"];

// The school's colour, or a neutral one for anything that isn't a school code.
export const schoolColor = (code, i = 0) => SCHOOL_COLORS[code] ?? OTHER[i % OTHER.length];