import { useState } from "react";
import { KeyRound } from "lucide-react";
import api from "../api/axios";
import { firstError, passwordOk } from "../lib/account";
import { getUser, updateUser } from "../lib/session";
import PasswordInput from "./PasswordInput";
import PasswordStrength from "./PasswordStrength";
import { Button, Field, Notice } from "./ui";

const blank = { current_password: "", new_password: "", new_password_confirmation: "" };

// Used in the Profile window, and on its own when a password must be changed.
export default function ChangePasswordForm({ onChanged, currentLabel = "Current password" }) {
  const me = getUser();
  const who = { username: me?.username ?? "", name: me?.name ?? "" };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const strong = passwordOk(form.new_password, who);
  const matches = form.new_password === form.new_password_confirmation;

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!strong) { setError("The new password doesn't meet all the requirements yet."); return; }
    if (!matches) { setError("The new passwords don't match."); return; }
    setBusy(true);
    try {
      await api.post("/change-password", form);
      updateUser({ must_change_password: false, password_weak: false });
      setForm(blank);
      setSuccess("Password changed.");
      onChanged?.();
    } catch (err) {
      setError(firstError(err, "Could not change the password."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "0.9rem" }}>
      {error && <Notice kind="error">{error}</Notice>}
      {success && <Notice kind="success">{success}</Notice>}
      <Field label={currentLabel} required>
        <PasswordInput autoComplete="current-password" required aria-label={currentLabel}
          value={form.current_password} onChange={set("current_password")} />
      </Field>
      <Field label="New password" required>
        <PasswordInput autoComplete="new-password" required aria-label="New password"
          value={form.new_password} onChange={set("new_password")} />
        <PasswordStrength password={form.new_password} who={who} />
      </Field>
      <Field label="Confirm new password" required
        hint={form.new_password_confirmation && !matches ? "The passwords don't match yet." : "You can't reuse your last 3 passwords."}>
        <PasswordInput autoComplete="new-password" required aria-label="Confirm new password"
          value={form.new_password_confirmation} onChange={set("new_password_confirmation")} />
      </Field>
      <div><Button type="submit" icon={KeyRound} disabled={busy || !strong || !matches}>{busy ? "Saving…" : "Change Password"}</Button></div>
    </form>
  );
}
