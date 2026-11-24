// The login session for this browser tab. It lives in sessionStorage, so
// closing the tab or the browser logs you out; you sign in again next time.
const TOKEN = "apms_token";
const USER = "apms_user";

function store() {
  try { return window.sessionStorage; } catch { return null; }
}

// Older versions kept the login in localStorage (it never expired). Remove it.
try {
  window.localStorage.removeItem("token");
  window.localStorage.removeItem("user");
} catch { /* storage blocked: nothing to clean */ }

export const getToken = () => store()?.getItem(TOKEN) ?? null;

export function getUser() {
  try { return JSON.parse(store()?.getItem(USER) || "null"); } catch { return null; }
}

export function setSession(token, user) {
  store()?.setItem(TOKEN, token);
  store()?.setItem(USER, JSON.stringify(user));
}

// Merges changes into the saved user and tells open components about it.
export function updateUser(patch) {
  const next = { ...(getUser() || {}), ...patch };
  store()?.setItem(USER, JSON.stringify(next));
  window.dispatchEvent(new Event("apms-user"));
  return next;
}

export function clearSession() {
  store()?.removeItem(TOKEN);
  store()?.removeItem(USER);
}

export const HOME_BY_ROLE = {
  president: "/dashboard",
  dean: "/dean/dashboard",
  vpaa: "/vpaa/dashboard",
  system_admin: "/admin/dashboard",
  department_head: "/dh/dashboard",
};