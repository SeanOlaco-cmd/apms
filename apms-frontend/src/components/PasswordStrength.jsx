import { Check, X } from "lucide-react";
import { passwordChecks, passwordStrength } from "../lib/account";

const LEVELS = [
  { label: "", color: "var(--line)" },
  { label: "Weak", color: "#c0262d" },
  { label: "Almost there", color: "#d18a12" },
  { label: "Strong", color: "#1f9d61" },
  { label: "Very strong", color: "#13804c" },
];

// Meter and checklist shown under a new-password box.
// `who` is { username, name } so the password can't contain them.
export default function PasswordStrength({ password, who }) {
  if (!password) return null;
  const level = passwordStrength(password, who);
  const checks = passwordChecks(password, who);
  return (
    <div className="ap-pw" aria-live="polite">
      <div className="ap-pw-meter">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} style={{ background: i <= level ? LEVELS[level].color : "var(--line)" }} />
        ))}
        <strong style={{ color: LEVELS[level].color }}>{LEVELS[level].label}</strong>
      </div>
      <ul className="ap-pw-list">
        {checks.map((c) => (
          <li key={c.label} className={c.ok ? "ok" : ""}>
            {c.ok ? <Check size={13} /> : <X size={13} />} {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
