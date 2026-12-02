import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Send, ShieldCheck, User } from "lucide-react";
import api from "../api/axios";
import { HOME_BY_ROLE, setSession } from "../lib/session";
import { PASSWORD_MAX } from "../lib/account";
import schoolLogo from "../assets/school-logo.png";
import campus from "../assets/background.jpg";

const firstError = (err, fallback) =>
  (err?.response?.data?.errors && Object.values(err.response.data.errors)[0]?.[0])
  || err?.response?.data?.message || fallback;

// Why the user landed back on the login page (see api/axios.js and IdleTimeout).
const ENDED = {
  idle: "You were signed out after 30 minutes without activity.",
  1: "Your session ended. This happens when your account signs in on another computer or the System Administrator changes it. Please sign in again.",
};

function PasswordInput({ id, value, onChange, placeholder, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className="ap-input-icon">
      <LockKeyhole size={17} aria-hidden="true" />
      <input id={id} className="ap-input" type={show ? "text" : "password"} autoComplete={autoComplete} required
        value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={PASSWORD_MAX}
        style={{ paddingRight: "2.8rem" }} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

// "Forgot password?": sends a request to the System Administrator, who checks who it is
// and hands over a temporary password in person. The reply is the same whether or not
// the username exists, so this screen can't be used to find usernames.
function ForgotPassword({ onBack }) {
  const [username, setUsername] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await api.post("/forgot-password", { username: username.trim(), note: note.trim() });
      setSent(res.data.message);
    } catch (err) {
      setError(err.response?.status === 429 ? "Too many requests. Wait a minute and try again." : firstError(err, "Could not send the request."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="ap-crumb" onClick={onBack}><ArrowLeft size={14} /> Back to sign in</button>
      <h1 className="ap-title" style={{ fontSize: "1.6rem", marginTop: "0.4rem" }}>Forgot password</h1>

      {sent ? (
        <>
          <div className="ap-notice ap-notice-success" role="status" style={{ margin: "1rem 0 1.2rem" }}><span>{sent}</span></div>
          <p className="ap-hint">
            You will get a temporary password. After you sign in with it, APMS will ask you to choose your own new password.
          </p>
          <button type="button" className="ap-btn ap-btn-primary" onClick={onBack} style={{ justifyContent: "center", width: "100%", height: "2.9rem", marginTop: "1.2rem" }}>
            Back to sign in
          </button>
        </>
      ) : (
        <>
          <p className="ap-subtitle" style={{ margin: "0.4rem 0 1.4rem" }}>
            Send a request to the System Administrator. They will confirm it is you and give you a temporary password.
          </p>
          {error && <div className="ap-notice ap-notice-error" role="alert" style={{ marginBottom: "1rem" }}><span>{error}</span></div>}
          <form onSubmit={send} style={{ display: "grid", gap: "1.1rem" }}>
            <div>
              <label className="ap-label" htmlFor="forgot-username">Username</label>
              <div className="ap-input-icon">
                <User size={17} aria-hidden="true" />
                <input id="forgot-username" className="ap-input" required autoComplete="username" maxLength={50}
                  value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. dh.bsit" />
              </div>
            </div>
            <div>
              <label className="ap-label" htmlFor="forgot-note">Note for the System Admin (optional)</label>
              <textarea id="forgot-note" className="ap-textarea" rows={2} maxLength={255}
                value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. your office or how to reach you" />
            </div>
            <button type="submit" className="ap-btn ap-btn-primary" disabled={busy || !username.trim()} style={{ justifyContent: "center", width: "100%", height: "2.9rem" }}>
              {busy ? "Sending…" : "Send Request"} <Send size={17} aria-hidden="true" />
            </button>
          </form>
        </>
      )}
    </>
  );
}

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const ended = new URLSearchParams(location.search).get("ended");
  const [notice, setNotice] = useState(location.state?.message ?? ENDED[ended] ?? "");

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.post("/login", { username: username.trim(), password });
      setSession(res.data.token, res.data.user);
      navigate(HOME_BY_ROLE[res.data.user.role] ?? "/login");
    } catch (err) {
      setError(err.response?.status === 429
        ? "Too many login attempts. Wait a minute and try again."
        : err.response?.data?.message || "Incorrect username or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="ap-login">
      <section className="ap-login-photo" style={{ backgroundImage: `url(${campus})` }} aria-label="City College of Tagaytay campus">
        <div>
          <img src={schoolLogo} alt="City College of Tagaytay crest" style={{ width: "4.5rem", marginBottom: "1.2rem" }} />
          <p className="ap-eyebrow" style={{ color: "rgba(255,255,255,0.85)" }}>City College of Tagaytay</p>
          <h2 style={{ fontSize: "2.2rem", fontWeight: 800, lineHeight: 1.15, margin: "0.4rem 0 0.8rem" }}>
            A Clearer View of Academic Progress.
          </h2>
          <p style={{ color: "rgba(255,255,255,0.85)" }}>Records, reviews, and reporting for the CCT academic community.</p>
        </div>
      </section>

      <section className="ap-login-pane">
        <div className="ap-login-card">
          {forgot ? (
            <ForgotPassword onBack={() => { setForgot(false); setError(""); }} />
          ) : (
            <>
              <p className="ap-eyebrow">City College of Tagaytay</p>
              <h1 className="ap-title" style={{ fontSize: "1.7rem" }}>Academic Performance Monitoring System</h1>
              <p className="ap-subtitle" style={{ margin: "0.5rem 0 1.5rem" }}>Sign in with your username.</p>

              {notice && !error && <div className="ap-notice ap-notice-info" role="status" style={{ marginBottom: "1rem" }}><span>{notice}</span></div>}
              {error && <div className="ap-notice ap-notice-error" role="alert" style={{ marginBottom: "1rem" }}><span>{error}</span></div>}

              <form onSubmit={handleLogin} style={{ display: "grid", gap: "1.1rem" }}>
                <div>
                  <label className="ap-label" htmlFor="login-id">Username</label>
                  <div className="ap-input-icon">
                    <User size={17} aria-hidden="true" />
                    <input id="login-id" className="ap-input" type="text" autoComplete="username" required
                      value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. dh.bsit" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="ap-label" htmlFor="login-password">Password</label>
                    <button type="button" className="ap-crumb" style={{ marginBottom: "0.4rem" }}
                      onClick={() => { setForgot(true); setError(""); setNotice(""); }}>
                      Forgot password?
                    </button>
                  </div>
                  <PasswordInput id="login-password" value={password} onChange={setPassword}
                    autoComplete="current-password" placeholder="Enter your password" />
                </div>
                <button type="submit" className="ap-btn ap-btn-primary" disabled={loading} aria-busy={loading}
                  style={{ justifyContent: "center", width: "100%", height: "2.9rem" }}>
                  {loading ? "Signing in…" : "Sign In"} <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>

              <p className="ap-hint" style={{ marginTop: "1.5rem", display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
                <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                You are signed out when you close the browser. Accounts are managed by the System Administrator.
              </p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
