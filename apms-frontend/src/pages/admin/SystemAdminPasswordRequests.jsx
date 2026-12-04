import { useState } from "react";
import { Check, Copy, History, KeyRound, Lock, X } from "lucide-react";
import api from "../../api/axios";
import useApi, { apiError } from "../../lib/useApi";
import { Button, Card, Empty, Loading, Notice, PageHeader, PagerNav, SectionTitle, usePager } from "../../components/ui";

const ROLES = { department_head: "Dept. Head", dean: "Dean", vpaa: "VPAA", president: "President", system_admin: "System Admin" };

const when = (iso) => (iso ? new Date(iso).toLocaleString("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
}) : "—");

function Account({ user }) {
  if (!user) return <span className="ap-hint">Deleted account</span>;
  const unit = [user.school?.code, user.program?.code].filter(Boolean).join(" · ");
  const locked = user.locked_until && new Date(user.locked_until) > new Date();
  return (
    <div>
      <p style={{ fontWeight: 600 }}>{user.name}</p>
      <p className="ap-hint" style={{ marginTop: 0 }}>
        @{user.username} · {ROLES[user.role] ?? user.role}{unit ? ` · ${unit}` : ""}
      </p>
      {locked && <span className="ap-badge b-rejected" style={{ marginTop: "0.3rem", gap: "0.3rem" }}><Lock size={12} /> Locked</span>}
    </div>
  );
}

// Shown once, right after approving: the temporary password to hand over in person.
function TemporaryPassword({ result, onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.temporary_password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="ap-modal-back">
      <div className="ap-modal" role="dialog" aria-modal="true" aria-label="Temporary password">
        <h2 className="ap-card-title">Temporary password</h2>
        <p className="ap-hint">{result.message}</p>
        <p style={{
          fontFamily: "ui-monospace, Consolas, monospace", fontSize: "1.5rem", fontWeight: 700, letterSpacing: "0.06em",
          textAlign: "center", padding: "1rem", margin: "1rem 0", borderRadius: "0.9rem", background: "var(--tile)",
          userSelect: "all",
        }}>
          {result.temporary_password}
        </p>
        <Notice kind="info">This is shown only once. Don't send it in a group chat; tell it to the person directly.</Notice>
        <div className="ap-form-actions">
          <Button variant="ghost" icon={copied ? Check : Copy} onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  );
}

export default function SystemAdminPasswordRequests() {
  const { data, loading, error: loadError, reload } = useApi("/password-requests", { initial: { pending: [], handled: [] } });
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState(null);

  const pending = data?.pending ?? [];
  const handled = data?.handled ?? [];
  const pendingPager = usePager(pending, 5);
  const handledPager = usePager(handled, 5);

  const approve = async (r) => {
    const name = r.user?.name ?? "this account";
    if (!window.confirm(`Give ${name} (@${r.user?.username}) a temporary password?\n\nTheir current password stops working, and they are signed out everywhere.`)) return;
    setBusy(r.id); setError(""); setSuccess("");
    try {
      const res = await api.post(`/password-requests/${r.id}/approve`);
      setResult(res.data);
      reload();
    } catch (err) {
      setError(apiError(err, "Could not approve the request."));
    } finally {
      setBusy(null);
    }
  };

  const deny = async (r) => {
    if (!window.confirm(`Deny the request for @${r.user?.username}? Their password stays the same.`)) return;
    setBusy(r.id); setError(""); setSuccess("");
    try {
      const res = await api.post(`/password-requests/${r.id}/deny`);
      setSuccess(res.data.message);
      reload();
    } catch (err) {
      setError(apiError(err, "Could not deny the request."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader crumb="Password Requests" title="Password Reset Requests" showYear={false}
        subtitle="People who used &quot;Forgot password?&quot; on the login page." />

      {loadError && <Notice kind="error">{loadError}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {success && <Notice kind="success">{success}</Notice>}

      <Card>
        <SectionTitle icon={KeyRound} tone="orange" title="Waiting for you"
          subtitle="Before approving, make sure the request really came from that person: ask them in person or call them."
          right={<PagerNav pager={pendingPager} label="open requests" />} />
        {loading ? <Loading /> : pending.length === 0 ? <Empty>No open requests.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th className="py-3 px-4">Requested</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Note</th>
                  <th className="py-3 px-4">From</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody>
                {pendingPager.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4" style={{ whiteSpace: "nowrap" }}>{when(r.created_at)}</td>
                    <td className="py-3 px-4"><Account user={r.user} /></td>
                    <td className="py-3 px-4" style={{ maxWidth: "16rem" }}>{r.note || <span className="ap-hint">—</span>}</td>
                    <td className="py-3 px-4" style={{ whiteSpace: "nowrap" }}>{r.ip || "—"}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2 justify-end">
                        <Button small icon={Check} onClick={() => approve(r)} disabled={busy === r.id}>Approve</Button>
                        <Button small variant="reject" icon={X} onClick={() => deny(r)} disabled={busy === r.id}>Deny</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle icon={History} tone="green" title="Handled" subtitle="The 50 most recent approved or denied requests."
          right={<PagerNav pager={handledPager} label="handled requests" />} />
        {loading ? <Loading /> : handled.length === 0 ? <Empty>Nothing handled yet.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th className="py-3 px-4">Requested</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Result</th>
                  <th className="py-3 px-4">By</th>
                  <th className="py-3 px-4">When</th>
                </tr>
              </thead>
              <tbody>
                {handledPager.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4" style={{ whiteSpace: "nowrap" }}>{when(r.created_at)}</td>
                    <td className="py-3 px-4"><Account user={r.user} /></td>
                    <td className="py-3 px-4">
                      <span className={`ap-badge ${r.status === "approved" ? "b-approved" : "b-rejected"}`}>
                        {r.status === "approved" ? "Approved" : "Denied"}
                      </span>
                    </td>
                    <td className="py-3 px-4">{r.handler?.name ?? "—"}</td>
                    <td className="py-3 px-4" style={{ whiteSpace: "nowrap" }}>{when(r.handled_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {result && <TemporaryPassword result={result} onClose={() => setResult(null)} />}
    </>
  );
}
