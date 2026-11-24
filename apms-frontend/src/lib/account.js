// Rules shared by the login, profile and user-management screens.
// They match the server's rules exactly.

export const PASSWORD_PATTERN = /^[A-Za-z0-9_@$!%*#?&.\-]{7,12}$/;
export const PASSWORD_HINT = "7-12 characters: letters, numbers and _ @ $ ! % * # ? & . -";

export const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,20}$/;
export const USERNAME_HINT = "3-20 characters: letters, numbers, dots and underscores (e.g. dh.bsit).";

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