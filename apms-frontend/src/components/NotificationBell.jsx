import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import api from "../api/axios";

const SEEN_KEY = "apms_notif_seen"; // newest notification already shown in a pop-up (this tab)

const timeAgo = (dateStr) => {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

const getSeen = () => { try { return Number(sessionStorage.getItem(SEEN_KEY) || 0); } catch { return 0; } };
const setSeen = (id) => { try { sessionStorage.setItem(SEEN_KEY, String(id)); } catch { /* ignore */ } };

// Bell in the header. Checks every 30 seconds. Right after login, and
// whenever something new arrives, unread notifications pop up on screen.
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [popup, setPopup] = useState([]);
  const ref = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/notifications");
      const list = res.data;
      setItems(list);
      const fresh = list.filter((n) => !n.read_at);
      setUnread(fresh.length);
      const newest = fresh.reduce((m, n) => Math.max(m, n.id), 0);
      const unseen = fresh.filter((n) => n.id > getSeen());
      if (unseen.length) setPopup(unseen.slice(0, 3));
      return newest;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(async () => {
      try {
        const res = await api.get("/notifications/unread-count");
        if (res.data.count !== unread) load();
      } catch { /* offline for a moment */ }
    }, 30000);
    return () => clearInterval(timer);
  }, [load, unread]);

  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const closePopup = () => {
    setSeen(items.reduce((m, n) => Math.max(m, n.id), getSeen()));
    setPopup([]);
  };

  const markRead = async (id) => {
    await api.put(`/notifications/${id}/read`).catch(() => {});
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)));
    setUnread((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await api.put("/notifications/mark-all-read").catch(() => {});
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    setUnread(0);
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="ap-bell" aria-label={`Notifications, ${unread} unread`}
        onClick={() => { setOpen(!open); closePopup(); }}>
        <Bell size={20} />
        {unread > 0 && <span className="ap-bell-count">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {open && (
        <div className="ap-notif-panel">
          <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid var(--line)" }}>
            <h3 className="text-sm font-semibold text-[var(--ink)]">Notifications</h3>
            {unread > 0 && <button type="button" onClick={markAllRead} className="text-xs font-semibold text-[var(--crimson)]">Mark all read</button>}
          </div>
          <div className="overflow-y-auto flex-1">
            {items.length === 0 ? <p className="ap-empty">No notifications yet.</p> : items.map((n) => (
              <button key={n.id} type="button" className={`ap-notif-item ${n.read_at ? "" : "unread"}`} onClick={() => !n.read_at && markRead(n.id)}>
                <p className="text-sm font-semibold text-[var(--ink)]">{n.title}</p>
                <p className="text-xs text-[var(--ink-2)] mt-0.5">{n.message}</p>
                <p className="text-[10px] text-[var(--muted)] mt-1">{timeAgo(n.created_at)}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {popup.length > 0 && !open && (
        <div className="ap-toast" role="status" aria-live="polite">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-[var(--ink)]">
              You have {unread} new notification{unread === 1 ? "" : "s"}
            </p>
            <button type="button" onClick={closePopup} aria-label="Dismiss" className="text-[var(--muted)]"><X size={18} /></button>
          </div>
          <div className="grid gap-2 mt-2">
            {popup.map((n) => (
              <div key={n.id}>
                <p className="text-sm font-semibold text-[var(--ink-2)]">{n.title}</p>
                <p className="text-xs text-[var(--muted)]">{n.message}</p>
              </div>
            ))}
          </div>
          <button type="button" className="ap-crumb mt-3" onClick={() => { setOpen(true); closePopup(); }}>View all notifications</button>
        </div>
      )}
    </div>
  );
}