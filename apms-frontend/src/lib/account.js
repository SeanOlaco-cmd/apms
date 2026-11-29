// Rules shared by the login, profile and user-management screens.
// They match the server's rules (app/Support/PasswordPolicy.php).

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;
export const PASSWORD_HINT = "8–64 characters with an uppercase letter, a lowercase letter, a number and a symbol.";

// Easy guesses the server refuses inside any password.
const COMMON = [
  "password", "passw0rd", "qwerty", "asdfgh", "zxcvbn", "123456", "12345678", "abc123", "admin", "welcome",
  "letmein", "iloveyou", "monkey", "dragon", "sunshine", "tagaytay", "citycollege", "apms", "changeme", "secret",
];

// Each requirement and whether the password meets it, for the checklist under the box.
export function passwordChecks(password = "", { username = "", name = "" } = {}) {
  const lower = password.toLowerCase();
  const common = COMMON.find((w) => lower.includes(w));
  const nameParts = String(name).toLowerCase().split(/[\s.,]+/).filter((p) => p.length >= 4);
  const personal = (username.length >= 3 && lower.includes(username.toLowerCase())) || nameParts.some((p) => lower.includes(p));
  return [
    { label: `${PASSWORD_MIN}–${PASSWORD_MAX} characters`, ok: password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX },
    { label: "An uppercase letter (A–Z)", ok: /[A-Z]/.test(password) },
    { label: "A lowercase letter (a–z)", ok: /[a-z]/.test(password) },
    { label: "A number (0–9)", ok: /\d/.test(password) },
    { label: "A symbol (like ! @ # $ %)", ok: /[^A-Za-z0-9]/.test(password) },
    { label: common ? `No common words ("${common}")` : "No common words like \"password\"", ok: password !== "" && !common },
    { label: "Not your username or name", ok: password !== "" && !personal },
  ];
}

export const passwordOk = (password, who) => passwordChecks(password, who).every((c) => c.ok);

// 0 (empty) to 4 (strong), for the meter.
export function passwordStrength(password = "", who) {
  if (!password) return 0;
  const met = passwordChecks(password, who).filter((c) => c.ok).length;
  if (met < 5) return 1;
  if (met < 7) return 2;
  return password.length >= 12 ? 4 : 3;
}

export const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,20}$/;
export const USERNAME_HINT = "3–20 characters: letters, numbers, dots and underscores (e.g. dh.bsit).";

// Simple questions for "Forgot password?". Must match the server's list.
export const SECURITY_QUESTIONS = [
  "What is the name of your first pet?",
  "What is your favorite food?",
  "What is your mother's first name?",
  "In what town or city were you born?",
  "What is your favorite color?",
  "What was the name of your elementary school?",
];

export const firstError = (err, fallback = "Something went wrong. Please try again.") =>
  (err?.response?.data?.errors && Object.values(err.response.data.errors)[0]?.[0])
  || err?.response?.data?.message || fallback;
