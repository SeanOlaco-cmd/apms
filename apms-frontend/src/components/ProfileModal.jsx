import { useEffect, useRef, useState } from "react";
import { Camera, Save, Trash2, X } from "lucide-react";
import api from "../api/axios";
import { SECURITY_QUESTIONS, USERNAME_HINT, USERNAME_PATTERN, firstError } from "../lib/account";
import { updateUser } from "../lib/session";
import ChangePasswordForm from "./ChangePasswordForm";
import { Button, Field, Notice, SelectInput } from "./ui";
import Avatar from "./Avatar";

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

function PhotoSection({ user, onUser }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    if (file.size > 2 * 1024 * 1024) { setError("Image must be 2 MB or smaller."); return; }
    setBusy(true); setError("");
    const data = new FormData();
    data.append("avatar", file);
    try {
      const res = await api.post("/profile/avatar", data, { headers: { "Content-Type": "multipart/form-data" } });
      onUser(updateUser({ avatar_path: res.data.avatar_path }));
    } catch (err) {
      setError(firstError(err, "Upload failed."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setError("");
    try {
      await api.delete("/profile/avatar");
      onUser(updateUser({ avatar_path: null }));
    } catch {
      setError("Could not remove the photo.");
    }
  };

  return (
    <div className="ap-modal-section">
      <p className="ap-section-label">Photo</p>
      <div className="flex items-center gap-4">
        <Avatar user={user} size={64} />
        <div className="flex gap-2 flex-wrap">
          <Button small variant="ghost" icon={Camera} onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? "Uploading…" : user?.avatar_path ? "Change photo" : "Upload photo"}
          </Button>
          {user?.avatar_path && <Button small variant="ghost" icon={Trash2} onClick={remove}>Remove</Button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={upload} />
      </div>
      {error && <div className="mt-3"><Notice kind="error">{error}</Notice></div>}
    </div>
  );
}

function UsernameSection({ user, onUser }) {
  const [username, setUsername] = useState(user?.username ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const valid = USERNAME_PATTERN.test(username);
  const changed = username !== (user?.username ?? "");

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const res = await api.put("/profile/username", { username });
      onUser(updateUser({ username: res.data.username }));
      setMsg({ ok: true, text: "Saved. Use this username the next time you log in." });
    } catch (err) {
      setMsg({ ok: false, text: firstError(err, "Could not save the username.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ap-modal-section">
      <p className="ap-section-label">Username</p>
      <Field label="Username (used to log in)" hint={username && !valid ? USERNAME_HINT : "You can change it any time."}>
        <div className="flex gap-2">
          <input className="ap-input" value={username} maxLength={20} autoComplete="username"
            onChange={(e) => { setUsername(e.target.value); setMsg(null); }} />
          <Button icon={Save} onClick={save} disabled={!valid || !changed || busy}>{busy ? "Saving…" : "Save"}</Button>
        </div>
      </Field>
      {msg && <div className="mt-2"><Notice kind={msg.ok ? "success" : "error"}>{msg.text}</Notice></div>}
    </div>
  );
}

function ThemeSection({ settings, onSettingsChange }) {
  return (
    <div className="ap-modal-section">
      <p className="ap-section-label">Theme</p>
      <div className="ap-seg" role="group" aria-label="Theme">
        {THEMES.map((t) => (
          <button key={t.value} type="button" aria-pressed={settings.theme === t.value}
            onClick={() => onSettingsChange({ theme: t.value })}>{t.label}</button>
        ))}
      </div>
      <p className="ap-hint">System follows your computer's setting. Saved on this computer.</p>
    </div>
  );
}

function SecuritySection({ user, onUser }) {
  const saved = user?.security_questions ?? [];
  const [form, setForm] = useState({
    question_1: saved[0] ?? SECURITY_QUESTIONS[0], answer_1: "",
    question_2: saved[1] ?? SECURITY_QUESTIONS[1], answer_2: "", current_password: "",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const ready = form.answer_1.trim() && form.answer_2.trim() && form.current_password && form.question_1 !== form.question_2;

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const res = await api.put("/profile/security-questions", form);
      onUser(updateUser({ security_questions: res.data.user.security_questions }));
      setForm((f) => ({ ...f, answer_1: "", answer_2: "", current_password: "" }));
      setMsg({ ok: true, text: "Saved. You can now use \"Forgot password?\" on the login page." });
    } catch (err) {
      setMsg({ ok: false, text: firstError(err, "Could not save the questions.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ap-modal-section">
      <p className="ap-section-label">Security questions (for "Forgot password?")</p>
      <p className="ap-hint" style={{ marginTop: 0, marginBottom: "0.8rem" }}>
        {saved.length ? "Your questions are set. Fill this in again only to change them." : "Not set yet. Without them, only the System Admin can reset your password."}
      </p>
      <div style={{ display: "grid", gap: "0.8rem" }}>
        {[1, 2].map((n) => (
          <div key={n} className="grid gap-2">
            <SelectInput value={form[`question_${n}`]} onChange={set(`question_${n}`)} options={SECURITY_QUESTIONS} />
            <input className="ap-input" placeholder="Your answer" autoComplete="off"
              value={form[`answer_${n}`]} onChange={(e) => set(`answer_${n}`)(e.target.value)} />
          </div>
        ))}
        {form.question_1 === form.question_2 && <Notice kind="error">Pick two different questions.</Notice>}
        <Field label="Current password (to confirm)">
          <input type="password" className="ap-input" autoComplete="current-password"
            value={form.current_password} onChange={(e) => set("current_password")(e.target.value)} />
        </Field>
        <div><Button icon={Save} onClick={save} disabled={!ready || busy}>{busy ? "Saving…" : "Save Questions"}</Button></div>
        {msg && <Notice kind={msg.ok ? "success" : "error"}>{msg.text}</Notice>}
      </div>
    </div>
  );
}

// Everything about the signed-in account in one place.
export default function ProfileModal({ user, onUser, settings, onSettingsChange, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ap-modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ap-modal ap-modal-wide" role="dialog" aria-modal="true" aria-label="Profile">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="ap-card-title">Profile</h2>
            <p className="ap-hint" style={{ marginTop: 0 }}>{user?.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-[var(--muted)]"><X size={20} /></button>
        </div>
        <PhotoSection user={user} onUser={onUser} />
        <UsernameSection user={user} onUser={onUser} />
        <ThemeSection settings={settings} onSettingsChange={onSettingsChange} />
        <div className="ap-modal-section">
          <p className="ap-section-label">Change password</p>
          <ChangePasswordForm />
        </div>
        <SecuritySection user={user} onUser={onUser} />
      </div>
    </div>
  );
}