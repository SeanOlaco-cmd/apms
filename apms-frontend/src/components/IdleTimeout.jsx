import { useCallback, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { clearSession } from "../lib/session";
import { Button } from "./ui";

const IDLE_MS = 30 * 60 * 1000;   // sign out after 30 minutes without activity
const WARN_MS = 60 * 1000;        // warn 1 minute before
const EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "wheel"];

// Signs the user out after 30 minutes of no mouse, keyboard or touch activity.
// Background checks (like the notification bell) do not count as activity.
export default function IdleTimeout() {
  const navigate = useNavigate();
  const last = useRef(Date.now());
  const [secondsLeft, setSecondsLeft] = useState(null);

  const signOut = useCallback(async () => {
    try { await api.post("/logout"); } catch { /* token may already be gone */ }
    clearSession();
    navigate("/login?ended=idle");
  }, [navigate]);

  useEffect(() => {
    let throttled = 0;
    const touch = () => {
      const now = Date.now();
      if (now - throttled < 1000) return; // at most once a second
      throttled = now;
      last.current = now;
    };
    EVENTS.forEach((e) => window.addEventListener(e, touch, { passive: true }));

    const timer = setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle >= IDLE_MS) signOut();
      else if (idle >= IDLE_MS - WARN_MS) setSecondsLeft(Math.ceil((IDLE_MS - idle) / 1000));
      else setSecondsLeft(null);
    }, 1000);

    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, touch));
      clearInterval(timer);
    };
  }, [signOut]);

  if (secondsLeft === null) return null;
  return (
    <div className="ap-modal-back" style={{ zIndex: 120 }}>
      <div className="ap-modal" role="alertdialog" aria-modal="true" aria-label="Are you still there?">
        <div className="flex items-center gap-3 mb-3">
          <span className="ap-tile-icon tone-orange"><Clock size={20} /></span>
          <h3 className="ap-card-title">Are you still there?</h3>
        </div>
        <p>For your security, you'll be signed out in <strong>{secondsLeft} second{secondsLeft === 1 ? "" : "s"}</strong> because there has been no activity.</p>
        <div className="flex gap-2 mt-4">
          <Button onClick={() => { last.current = Date.now(); setSecondsLeft(null); }}>Stay signed in</Button>
          <Button variant="ghost" onClick={signOut}>Sign out now</Button>
        </div>
      </div>
    </div>
  );
}
