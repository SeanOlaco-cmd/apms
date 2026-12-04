import { useEffect, useState } from "react";
import { History, Lock, LogIn, ShieldAlert, ShieldCheck } from "lucide-react";
import useApi from "../../lib/useApi";
import { num } from "../../lib/format";
import {
  Card, Empty, Field, Loading, Notice, PageHeader, PagerNav, Pills, SearchBox, SectionTitle, Tile, TileGrid, usePager,
} from "../../components/ui";

const TABS = [
  { value: "logins", label: "Login history" },
  { value: "activity", label: "Activity log" },
];

const EVENTS = {
  success: ["Signed in", "b-approved"],
  failed: ["Wrong password", "b-pending"],
  locked: ["Account locked", "b-rejected"],
  blocked: ["Blocked (locked/inactive)", "b-rejected"],
  logout: ["Signed out", "b-neutral"],
  reset_requested: ["Asked for reset", "b-awaiting"],
  password_reset: ["Password reset", "b-awaiting"],
};
const EVENT_PILLS = [{ value: "", label: "All" }, ...Object.entries(EVENTS).map(([value, [label]]) => ({ value, label }))];

const ACTIONS = ["approved", "returned", "submitted", "created", "updated", "corrected", "deleted", "replaced", "unlocked", "denied", "changed", "restored", "downloaded"];
const ACTION_PILLS = [{ value: "", label: "All" }, ...ACTIONS.map((a) => ({ value: a, label: a[0].toUpperCase() + a.slice(1) }))];

const ROLES = { department_head: "Dept. Head", dean: "Dean", vpaa: "VPAA", president: "President", system_admin: "System Admin" };

const when = (iso) => new Date(iso).toLocaleString("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit",
});

// "Chrome on Windows" from the browser's user-agent text.
function device(ua = "") {
  const browser = /Edg\//.test(ua) ? "Edge" : /Brave/.test(ua) ? "Brave" : /OPR\//.test(ua) ? "Opera"
    : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS"
    : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return [browser, os].filter(Boolean).join(" on ") || "—";
}

// Waits until the user stops typing before searching.
function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

function DateRange({ from, to, setFrom, setTo }) {
  return (
    <div className="flex gap-3 flex-wrap">
      <Field label="From"><input type="date" className="ap-input" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></Field>
      <Field label="To"><input type="date" className="ap-input" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></Field>
    </div>
  );
}

const query = (params) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return q ? `?${q}` : "";
};

function LoginHistory() {
  const [search, setSearch] = useState("");
  const [event, setEvent] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const s = useDebounced(search);
  const { data, loading, error } = useApi(`/security/logins${query({ search: s, event, from, to })}`, { initial: { events: [], summary: {} } });
  const rows = data.events ?? [];
  const sum = data.summary ?? {};
  const pager = usePager(rows, 10, `${s}|${event}|${from}|${to}`);

  return (
    <>
      <Card>
        <TileGrid min="10rem">
          <Tile icon={LogIn} tone="green" label="Sign-ins (24 h)" value={num(sum.logins_24h ?? 0)} />
          <Tile icon={ShieldAlert} tone="orange" label="Failed attempts (24 h)" value={num(sum.failed_24h ?? 0)} />
          <Tile icon={Lock} tone="red" label="Locked right now" value={num(sum.locked_now ?? 0)}
            note={sum.locked_now ? "Unlock them in User Management" : ""} />
        </TileGrid>
      </Card>

      <Card>
        <div className="ap-toolbar mb-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Search username, name or IP address…" />
          <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
        </div>
        <div className="mb-4 flex items-center gap-3 flex-wrap">
          <Pills label="Event" options={EVENT_PILLS} value={event} onChange={setEvent} />
          <PagerNav pager={pager} label="sign-in events" />
        </div>
        {error && <Notice kind="error">{error}</Notice>}
        {loading ? <Loading /> : rows.length === 0 ? <Empty>No sign-in events match these filters.</Empty> : (
          <div className="ap-table-wrap">
            <table className="ap-table">
              <thead><tr>{["When", "Account", "Event", "IP address", "Device"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr></thead>
              <tbody>
                {pager.rows.map((e) => {
                  const [label, cls] = EVENTS[e.event] ?? [e.event, "b-neutral"];
                  return (
                    <tr key={e.id}>
                      <td className="py-3 px-4" style={{ whiteSpace: "nowrap" }}>{when(e.created_at)}</td>
                      <td className="py-3 px-4">
                        <span className="strong">{e.user?.name ?? "Unknown account"}</span>
                        <p className="ap-hint" style={{ marginTop: 0 }}>@{e.username || e.user?.username || "—"}</p>
                      </td>
                      <td className="py-3 px-4"><span className={`ap-badge ${cls}`}>{label}</span></td>
                      <td className="py-3 px-4">{e.ip ?? "—"}</td>
                      <td className="py-3 px-4">{device(e.user_agent)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {rows.length >= 500 && <p className="ap-hint mt-3">Showing the newest 500. Use the filters to look further back.</p>}
      </Card>
    </>
  );
}

function ActivityLog() {
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const s = useDebounced(search);
  const { data: rows, loading, error } = useApi(`/security/activity${query({ search: s, action, from, to })}`);
  const pager = usePager(rows, 10, `${s}|${action}|${from}|${to}`);

  return (
    <Card>
      <div className="ap-toolbar mb-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search a name or what was done…" />
        <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
      </div>
      <div className="mb-4 flex items-center gap-3 flex-wrap">
        <Pills label="Action" options={ACTION_PILLS} value={action} onChange={setAction} />
        <PagerNav pager={pager} label="activity" />
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      {loading ? <Loading /> : rows.length === 0 ? <Empty>No activity matches these filters.</Empty> : (
        <div className="ap-table-wrap">
          <table className="ap-table">
            <thead><tr>{["When", "Who", "What happened", "IP address"].map((h) => <th key={h} className="py-3 px-4">{h}</th>)}</tr></thead>
            <tbody>
              {pager.rows.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4" style={{ whiteSpace: "nowrap" }}>{when(a.created_at)}</td>
                  <td className="py-3 px-4">
                    <span className="strong">{a.user_name ?? "—"}</span>
                    <p className="ap-hint" style={{ marginTop: 0 }}>{ROLES[a.role] ?? a.role}</p>
                  </td>
                  <td className="py-3 px-4">{a.description}</td>
                  <td className="py-3 px-4">{a.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length >= 500 && <p className="ap-hint mt-3">Showing the newest 500. Use the filters to look further back.</p>}
    </Card>
  );
}

// System Admin: who signed in (or tried to), and who changed what.
export default function SystemAdminSecurity() {
  const [tab, setTab] = useState("logins");
  return (
    <>
      <PageHeader crumb="Security Log" title="Security Log" showYear={false}
        subtitle="Sign-ins, failed attempts and locked accounts, plus every approval and change made in the system." />
      <Card>
        <SectionTitle icon={tab === "logins" ? ShieldCheck : History} tone="blue"
          title={tab === "logins" ? "Login history" : "Activity log"}
          subtitle={tab === "logins"
            ? "Accounts lock for 15 minutes after 5 wrong passwords. You get a notification when that happens."
            : "Approvals, returns and every record created, changed or deleted. Student names are never shown here."}
          right={<Pills label="View" options={TABS} value={tab} onChange={setTab} />} />
      </Card>
      {tab === "logins" ? <LoginHistory /> : <ActivityLog />}
    </>
  );
}
