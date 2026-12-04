import { useState } from "react";
import { LockOpen, Plus, RefreshCw, Save, X } from "lucide-react";
import api from "../../api/axios";
import useApi from "../../lib/useApi";
import { useAcademic } from "../../context/AcademicContext";
import { USERNAME_HINT, USERNAME_PATTERN, firstError, passwordOk } from "../../lib/account";
import PasswordInput from "../../components/PasswordInput";
import PasswordStrength from "../../components/PasswordStrength";
import { getUser } from "../../lib/session";
import { programName } from "../../lib/academic";
import {
  Button, Card, Empty, Field, Loading, Notice, PageHeader, PagerNav, Pills, SearchBox, SelectInput, TextInput, usePager,
} from "../../components/ui";

const ROLES = [
  { value: "president", label: "President" },
  { value: "vpaa", label: "VPAA" },
  { value: "dean", label: "Dean" },
  { value: "department_head", label: "Department Head" },
  { value: "system_admin", label: "Substitute System Admin" },
];
const roleLabel = (role) => ROLES.find((r) => r.value === role)?.label ?? role;
const ROLE_PILLS = [{ value: "all", label: "All" }, ...ROLES.map((r) => ({ ...r, label: r.value === "system_admin" ? "System Admin" : r.label }))];

const emptyForm = { name: "", username: "", email: "", password: "", role: "dean", school_id: "", program_id: "" };

// The position an account holds: one active account per position.
const slotKey = (u) => ({
  dean: `dean:${u.school_id}`,
  department_head: `dh:${u.program_id}`,
}[u.role] ?? u.role);

const isLocked = (u) => !!u.locked_until && new Date(u.locked_until) > new Date();
const lastLogin = (u) => (u.last_login_at
  ? new Date(u.last_login_at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
  : "Never");

const positionText = (u) => [roleLabel(u.role), u.school?.code, u.program ? programName(u.program) : null].filter(Boolean).join(" · ");

export default function SystemAdminUsers() {
  const me = getUser();
  const { schools, schoolPrograms } = useAcademic();
  const { data: users, loading, error: loadError, reload } = useApi("/users");

  // mode: null | "new" | "edit" | "replace"
  const [mode, setMode] = useState(null);
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setRole = (value) => setForm((f) => ({ ...f, role: value, school_id: "", program_id: "" }));
  const setSchool = (value) => setForm((f) => ({ ...f, school_id: value, program_id: "" }));
  const programs = form.school_id ? schoolPrograms(form.school_id) : [];
  const needsSchool = ["dean", "department_head"].includes(form.role);
  const needsProgram = form.role === "department_head";

  const open = (nextMode, user = null) => {
    setMode(nextMode); setTarget(user); setError(""); setSuccess("");
    setForm(nextMode === "edit"
      ? { ...emptyForm, name: user.name, username: user.username ?? "", email: user.email ?? "" }
      : emptyForm);
    window.scrollTo?.(0, 0);
  };
  const close = () => { setMode(null); setTarget(null); setForm(emptyForm); setError(""); };

  const usernameOk = USERNAME_PATTERN.test(form.username);
  const who = { username: form.username || target?.username || "", name: form.name || target?.name || "" };
  const passwordGood = passwordOk(form.password, who);
  const canSave = !busy && form.name.trim() && usernameOk && (
    mode === "edit" ? (!form.password || passwordGood)
      : passwordGood && (mode === "replace" || ((!needsSchool || form.school_id) && (!needsProgram || form.program_id)))
  );

  const save = async () => {
    setBusy(true); setError(""); setSuccess("");
    const base = { name: form.name.trim(), username: form.username.trim(), email: form.email.trim() || null };
    try {
      if (mode === "new") {
        await api.post("/users", { ...base, password: form.password, role: form.role, school_id: form.school_id || null, program_id: form.program_id || null });
        setSuccess(`${base.name} was added. They must change their password when they first log in.`);
      } else if (mode === "edit") {
        await api.put(`/users/${target.id}`, form.password ? { ...base, password: form.password } : base);
        setSuccess(form.password
          ? `${base.name} was updated with a new password. They must change it at their next login.`
          : `${base.name} was updated.`);
      } else {
        const res = await api.post(`/users/${target.id}/replace`, { ...base, password: form.password });
        setSuccess(res.data.message);
      }
      close();
      reload();
    } catch (err) {
      setError(firstError(err, "Could not save. Please check all fields."));
    } finally {
      setBusy(false);
    }
  };

  const unlock = async (u) => {
    setError(""); setSuccess("");
    try {
      await api.post(`/users/${u.id}/unlock`);
      setSuccess(`${u.name} can log in again.`);
      reload();
    } catch (err) {
      setError(firstError(err, `Could not unlock ${u.name}.`));
    }
  };

  const activate = async (u) => {
    setError(""); setSuccess("");
    try {
      await api.put(`/users/${u.id}`, { is_active: true });
      setSuccess(`${u.name} is active again.`);
      reload();
    } catch (err) {
      setError(firstError(err, `Could not activate ${u.name}.`));
    }
  };

  // Positions that have more than one active account (made before the one-per-position rule).
  const counts = users.filter((u) => u.is_active).reduce((m, u) => ({ ...m, [slotKey(u)]: (m[slotKey(u)] ?? 0) + 1 }), {});
  const duplicates = users.filter((u) => u.is_active && counts[slotKey(u)] > 1);

  const needle = query.trim().toLowerCase();
  const rows = users
    .filter((u) => roleFilter === "all" || u.role === roleFilter)
    .filter((u) => !needle || [u.name, u.username, u.email].join(" ").toLowerCase().includes(needle));
  const pager = usePager(rows, 10, `${roleFilter}|${needle}`);

  const title = { new: "New Account", edit: `Edit · ${target?.name}`, replace: `Replace · ${target?.name}` }[mode];

  return (
    <>
      <PageHeader crumb="User Management" title="User Management" showYear={false}
        subtitle="One account per position. To hand a position to someone new, use Replace."
        right={!mode && <Button icon={Plus} onClick={() => open("new")}>Add New User</Button>} />

      <Notice kind="info">
        <strong>Replace</strong> deactivates the current account and creates the new one in the same step, so a position is never left
        empty and never has two accounts. Roles can't be edited. New accounts and new passwords must be changed by the owner at their next login.
      </Notice>
      {duplicates.length > 0 && (
        <Notice kind="error">
          These positions have more than one active account: {duplicates.map((u) => `${u.name} (${positionText(u)})`).join(", ")}.
          Use Replace on the account that should stay to remove the extra one.
        </Notice>
      )}
      {loadError && <Notice kind="error">{loadError}</Notice>}
      {success && <Notice kind="success">{success}</Notice>}
      {!mode && error && <Notice kind="error">{error}</Notice>}

      {mode && (
        <Card>
          <h2 className="ap-card-title mb-4">{title}</h2>
          {mode === "replace" && (
            <div className="mb-4"><Notice kind="info">
              New person for <strong>{positionText(target)}</strong>. {target.name}'s account will be deactivated.
            </Notice></div>
          )}
          {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

          <div className="ap-form-grid">
            <Field label="Full name" required>
              <TextInput value={form.name} onChange={(e) => set("name")(e.target.value)} placeholder="e.g. Maria L. Santos" />
            </Field>
            <Field label="Username (used to log in)" required hint={form.username && !usernameOk ? USERNAME_HINT : "e.g. dh.bsit or mlsantos"}>
              <TextInput value={form.username} maxLength={20} onChange={(e) => set("username")(e.target.value)} placeholder="e.g. dh.bsit" />
            </Field>
            <Field label="Email (optional)">
              <input type="email" className="ap-input" value={form.email} onChange={(e) => set("email")(e.target.value)} placeholder="name@cct.edu.ph" />
            </Field>
            <Field label={mode === "edit" ? "New password (leave blank to keep)" : "Initial password"} required={mode !== "edit"}
              hint={form.password ? "" : "The owner must change it the first time they log in."}>
              <PasswordInput autoComplete="new-password" aria-label="Password"
                value={form.password} onChange={(e) => set("password")(e.target.value)} />
              <PasswordStrength password={form.password} who={who} />
            </Field>

            {mode === "new" ? (
              <>
                <Field label="Role" required>
                  <SelectInput value={form.role} onChange={setRole} options={ROLES} />
                </Field>
                {needsSchool && (
                  <Field label="School" required>
                    <SelectInput value={form.school_id} onChange={setSchool} placeholder="Select school…"
                      options={schools.map((s) => ({ value: String(s.id), label: `${s.code} · ${s.name}` }))} />
                  </Field>
                )}
                {needsProgram && (
                  <Field label="Program" required>
                    <SelectInput value={form.program_id} onChange={set("program_id")} disabled={!form.school_id}
                      placeholder={form.school_id ? "Select program…" : "Select a school first"}
                      options={programs.map((p) => ({ value: String(p.id), label: `${p.code} · ${p.name}` }))} />
                  </Field>
                )}
              </>
            ) : (
              <Field label="Position (cannot be changed)" className="span-2">
                <input className="ap-input" readOnly value={positionText(target)} />
              </Field>
            )}
          </div>
          <div className="ap-form-actions">
            <Button icon={Save} onClick={save} disabled={!canSave}>
              {busy ? "Saving…" : { new: "Create Account", edit: "Save Changes", replace: "Replace Account" }[mode]}
            </Button>
            <Button variant="ghost" icon={X} onClick={close}>Cancel</Button>
          </div>
        </Card>
      )}

      <div className="ap-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search name or username…" />
        <Pills label="Role" options={ROLE_PILLS} value={roleFilter} onChange={setRoleFilter} />
      </div>

      <Card>
        {!loading && rows.length > 0 && <div className="flex mb-3"><PagerNav pager={pager} label="users" /></div>}
        {loading ? <Loading /> : rows.length === 0 ? <Empty>No users match these filters.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>{["Name", "Username", "Role", "School", "Program", "Last login", "Status", "Action"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr>
              </thead>
              <tbody>
                {pager.rows.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 strong">{u.name}</td>
                    <td className="py-3 px-4">{u.username ?? "—"}</td>
                    <td className="py-3 px-4">{roleLabel(u.role)}</td>
                    <td className="py-3 px-4">{u.school?.code ?? "—"}</td>
                    <td className="py-3 px-4">{u.program ? programName(u.program) : "—"}</td>
                    <td className="py-3 px-4" title={u.last_login_ip ? `From ${u.last_login_ip}` : ""}>{lastLogin(u)}</td>
                    <td className="py-3 px-4">
                      <span className={`ap-badge ${u.is_active ? "b-approved" : "b-neutral"}`}>{u.is_active ? "Active" : "Inactive"}</span>
                      {isLocked(u) && <span className="ap-badge b-rejected" style={{ marginLeft: "0.35rem" }}>Locked</span>}
                      {u.must_change_password && u.is_active ? <p className="ap-hint">Must change password</p> : null}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        {isLocked(u) && <Button small icon={LockOpen} onClick={() => unlock(u)}>Unlock</Button>}
                        {u.is_active && <Button small variant="ghost" onClick={() => open("edit", u)}>Edit</Button>}
                        {u.is_active && u.id !== me?.id && (
                          <Button small variant="reject" icon={RefreshCw} onClick={() => open("replace", u)}>Replace</Button>
                        )}
                        {u.id === me?.id && <span className="ap-hint" style={{ alignSelf: "center", marginTop: 0 }}>Your account</span>}
                        {!u.is_active && <Button small variant="ghost" onClick={() => activate(u)}>Activate</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
