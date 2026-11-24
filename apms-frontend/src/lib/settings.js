// The only display preference left is the theme. It is saved on this
// computer (localStorage) so it applies even on the login screen.
const KEY = "apms_settings";

export const DEFAULT_SETTINGS = { theme: "light" }; // "light" | "dark" | "system"

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { theme: saved.theme ?? DEFAULT_SETTINGS.theme };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try { localStorage.setItem(KEY, JSON.stringify({ theme: settings.theme })); } catch { /* ignore */ }
}

function resolveTheme(theme) {
  if (theme === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return theme;
}

export function applySettings(settings) {
  const root = document.documentElement;
  root.setAttribute("data-theme", resolveTheme(settings.theme));
  // Text size, table density and the animation switch were removed from the
  // settings (browser zoom covers text size). Clear what older versions set.
  root.removeAttribute("data-density");
  root.removeAttribute("data-animations");
  root.style.fontSize = "";
}