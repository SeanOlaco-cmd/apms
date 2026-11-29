import { useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { AcademicProvider, useAcademic } from "../context/AcademicContext";
import AccountMenu from "./AccountMenu";
import ChangePasswordForm from "./ChangePasswordForm";
import IdleTimeout from "./IdleTimeout";
import NotificationBell from "./NotificationBell";
import { HAS_BELL, accountLabel, navFor, sidebarLabel } from "../lib/nav";
import { getUser } from "../lib/session";
import logo from "../assets/school-logo.png";

// Clicking the school logo 5 times quickly opens Backup & Recovery.
// Only the System Admin can do this; it is not in the menu on purpose.
const SECRET_CLICKS = 5;
const SECRET_WINDOW_MS = 2500;

// Shown instead of the page when the owner must choose a new password: a
// brand-new account, one the System Admin reset, or a password that no longer
// meets the security rules.
function MustChangePassword({ onDone }) {
  const weak = !!getUser()?.password_weak;
  return (
    <section className="ap-card" style={{ maxWidth: "32rem" }}>
      <div className="flex items-center gap-3 mb-3">
        <span className="ap-tile-icon tone-orange"><KeyRound size={20} /></span>
        <div>
          <h1 className="ap-card-title">Choose a new password</h1>
          <p className="ap-hint" style={{ marginTop: 0 }}>
            {weak
              ? "Your password doesn't meet the new security rules. Choose a stronger one before continuing."
              : "Your password was set by the System Administrator. Pick your own before continuing."}
          </p>
        </div>
      </div>
      <ChangePasswordForm onChanged={onDone} currentLabel="Password you used to log in" />
    </section>
  );
}

function Shell({ role }) {
  const { school, modules } = useAcademic();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const items = navFor(role, { modules });
  const [mustChange, setMustChange] = useState(() => !!getUser()?.must_change_password);
  const clicks = useRef([]);

  const isActive = (path) =>
    pathname === path || (path !== "/dashboard" && pathname.startsWith(`${path}/`));

  const onLogoClick = () => {
    if (role !== "system_admin") return;
    const now = Date.now();
    clicks.current = [...clicks.current.filter((t) => now - t < SECRET_WINDOW_MS), now];
    if (clicks.current.length >= SECRET_CLICKS) {
      clicks.current = [];
      navigate("/admin/backup");
    }
  };

  return (
    <div className="ap-canvas">
      <IdleTimeout />
      <header className="ap-header">
        <div className="ap-brand">
          <div className="ap-brand-logo" onClick={onLogoClick}>
            <img src={logo} alt="City College of Tagaytay crest" draggable={false} />
          </div>
          <div className="min-w-0">
            <div className="ap-brand-title">City College of Tagaytay <span className="ap-chip-cct">CCT</span></div>
            <div className="ap-brand-sub">CCT Academic Affairs</div>
          </div>
        </div>
        <div className="ap-header-tools">
          {HAS_BELL.includes(role) && !mustChange && <NotificationBell />}
          <AccountMenu label={accountLabel(role, school)} />
        </div>
      </header>

      <div className="ap-layout">
        <aside className="ap-sidebar" aria-label="Main navigation">
          <p className="ap-sidebar-label">{sidebarLabel(role, school)}</p>
          <nav className="ap-nav">
            {items.map(({ label, path, icon: Icon }) => (
              <button key={path} type="button" className="ap-nav-item" disabled={mustChange}
                aria-current={isActive(path) ? "page" : undefined} onClick={() => navigate(path)}>
                <Icon size={20} className="shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>
        <main className="ap-content">
          {mustChange ? <MustChangePassword onDone={() => setMustChange(false)} /> : <Outlet />}
        </main>
      </div>
    </div>
  );
}

export default function AppShell({ role }) {
  return (
    <AcademicProvider>
      <Shell role={role} />
    </AcademicProvider>
  );
}
