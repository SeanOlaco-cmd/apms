import { useEffect, useRef, useState } from "react";
import { ChevronDown, Info, LogOut, UserCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { clearSession, getUser, updateUser } from "../lib/session";
import { applySettings, loadSettings, saveSettings } from "../lib/settings";
import AboutModal from "./AboutModal";
import Avatar from "./Avatar";
import ProfileModal from "./ProfileModal";

const ROLE_LABELS = {
  president: "President",
  dean: "Dean",
  vpaa: "VPAA",
  department_head: "Department Head",
  system_admin: "System Admin",
};

export default function AccountMenu({ label }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(getUser);
  const [settings, setSettings] = useState(loadSettings);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState(null); // "profile" | "about" | null
  const menuRef = useRef(null);

  const updateSettings = (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
    applySettings(next);
  };

  // Refresh the saved copy of the account once (name/photo may have changed).
  useEffect(() => {
    api.get("/me").then((res) => setUser(updateUser(res.data))).catch(() => {});
    const sync = () => setUser(getUser());
    window.addEventListener("apms-user", sync);
    return () => window.removeEventListener("apms-user", sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const logout = async () => {
    setOpen(false);
    try { await api.post("/logout"); } catch { /* token may already be gone */ }
    clearSession();
    navigate("/login");
  };

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}
          className="flex items-center gap-3 rounded-2xl pl-2 pr-3 py-2 bg-[var(--card)] shadow-[var(--shadow-tile)] hover:brightness-95 transition max-w-[22rem]">
          <Avatar user={user} size={40} />
          <span className="text-sm font-semibold text-[var(--ink-2)] leading-tight text-left">
            {label ?? ROLE_LABELS[user?.role] ?? user?.role}
          </span>
          <ChevronDown size={16} className="text-[var(--muted)] shrink-0" />
        </button>

        {open && (
          <div role="menu" className="ap-menu">
            <div className="ap-menu-head flex items-center gap-3">
              <Avatar user={user} size={44} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--ink)] truncate">{user?.name}</p>
                <p className="text-xs text-[var(--muted)] truncate">@{user?.username}</p>
              </div>
            </div>
            <div className="p-2">
              <button role="menuitem" className="ap-menu-item" onClick={() => { setOpen(false); setPanel("profile"); }}>
                <UserCircle size={17} /> Profile
              </button>
              <button role="menuitem" className="ap-menu-item" onClick={() => { setOpen(false); setPanel("about"); }}>
                <Info size={17} /> About
              </button>
            </div>
            <div className="p-2" style={{ borderTop: "1px solid var(--line)" }}>
              <button role="menuitem" className="ap-menu-item danger" onClick={logout}><LogOut size={17} /> Logout</button>
            </div>
          </div>
        )}
      </div>

      {panel === "profile" && (
        <ProfileModal user={user} onUser={setUser} settings={settings} onSettingsChange={updateSettings}
          onClose={() => setPanel(null)} />
      )}
      {panel === "about" && <AboutModal onClose={() => setPanel(null)} />}
    </>
  );
}