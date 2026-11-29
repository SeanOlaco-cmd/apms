import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck, User } from "lucide-react";
import api from "../api/axios";
import { HOME_BY_ROLE, setSession } from "../lib/session";
import { PASSWORD_MAX, passwordOk } from "../lib/account";
import PasswordStrength from "../components/PasswordStrength";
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

// "Forgot password?": username, then the account's two security questions, then a new password.
function ForgotPassword({ onBack, onDone }) {
  const [step, setStep] = useState("username"); // username | answers
  const [username, setUsername] = useState("");
  const [questions, setQuestions] = useState([]);
  const [form, setForm] = useState({ answer_1: "", answer_2: "", new_password: "", new_password_confirmation: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const findQuestions = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await api.post("/forgot-password/questions", { username: username.trim() });
      setQuestions(res.data.questions);
      setStep("answers");
    } catch (err) {
      setError(err.response?.status === 429 ? "Too many tries. Wait a minute and try again." : firstError(err, "Could not find that account."));
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    setError("");
    if (form.new_password !== form.new_password_confirmation) { setError("The new passwords don't match."); return; }
    if (!passwordOk(form.new_password, { username: username.trim() })) {
      setError("The new password doesn't meet all the requirements yet.");
      return;
    }
    setBusy(true);
    try {
      await api.post("/forgot-password/reset", { username: username.trim(), ...form });
      onDone("Password reset. Log in with your new password.");
    } catch (err) {
      setError(err.response?.status === 429 ? "Too many tries. Wait a minute and try again." : firstError(err, "Could not reset the password."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="ap-crumb" onClick={onBack}><ArrowLeft size={14} /> Back to sign in</button>
      <h1 className="ap-title" style={{ fontSize: "1.6rem", marginTop: "0.4rem" }}>Forgot password</h1>
      <p className="ap-subtitle" style={{ margin: "0.4rem 0 1.4rem" }}>
        {step === "username" ? "Enter your username to see your security questions." : "Answer your two questions, then choose a new password."}
      </p>
      {error && <div className="ap-notice ap-notice-error" role="alert" style={{ marginBottom: "1rem" }}><span>{error}</span></div>}

      {step === "username" ? (
        <form onSubmit={findQuestions} style={{ display: "grid", gap: "1.1rem" }}>
          <div>
            <label className="ap-label" htmlFor="forgot-username">Username</label>
            <div className="ap-input-icon">
              <User size={17} aria-hidden="true" />
              <input id="forgot-username" className="ap-input" required autoComplete="username"
                value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. dh.bsit" />
            </div>
          </div>
          <button type="submit" className="ap-btn ap-btn-primary" disabled={busy} style={{ justifyContent: "center", width: "100%", height: "2.9rem" }}>
            {busy ? "Checking…" : "Continue"} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
      ) : (
        <form onSubmit={reset} style={{ display: "grid", gap: "1rem" }}>
          {questions.map((q, i) => (
            <div key={q}>
              <label className="ap-label" htmlFor={`answer-${i}`}>{q}</label>
              <input id={`answer-${i}`} className="ap-input" required autoComplete="off"
                value={form[`answer_${i + 1}`]} onChange={(e) => set(`answer_${i + 1}`)(e.target.value)} />
            </div>
          ))}
          <div>
            <label className="ap-label" htmlFor="forgot-new">New password</label>
            <PasswordInput id="forgot-new" value={form.new_password} onChange={set("new_password")} autoComplete="new-password" placeholder="8 or more characters" />
            <PasswordStrength password={form.new_password} who={{ username: username.trim() }} />
          </div>
          <div>
            <label className="ap-label" htmlFor="forgot-confirm">Confirm new password</label>
            <PasswordInput id="forgot-confirm" value={form.new_password_confirmation} onChange={set("new_password_confirmation")} autoComplete="new-password" placeholder="Type it again" />
          </div>
          <button type="submit" className="ap-btn ap-btn-primary" disabled={busy} style={{ justifyContent: "center", width: "100%", height: "2.9rem" }}>
            {busy ? "Saving…" : "Reset Password"} <KeyRound size={17} aria-hidden="true" />
          </button>
        </form>
      )}
      <p className="ap-hint" style={{ marginTop: "1.2rem" }}>
        Can't answer the questions, or don't recognize them? Ask the System Administrator to give you a new password.
      </p>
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
            <ForgotPassword onBack={() => setForgot(false)}
              onDone={(msg) => { setForgot(false); setNotice(msg); setPassword(""); setError(""); }} />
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
