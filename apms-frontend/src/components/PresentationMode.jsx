import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize, X } from "lucide-react";

// Full-screen slideshow for meetings. slides: [{ title, subtitle?, content }].
// Keys: → / Space / Page Down = next, ← / Page Up = back, Home / End, Esc = close.
export default function PresentationMode({ slides, onClose }) {
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const box = useRef(null);
  const last = slides.length - 1;

  const go = useCallback((n) => setIndex((i) => Math.min(last, Math.max(0, typeof n === "function" ? n(i) : n))), [last]);

  const exit = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    onClose();
  }, [onClose]);

  const fullscreen = () => box.current?.requestFullscreen?.().catch(() => {});

  useEffect(() => {
    fullscreen();
    // Leaving full screen with the browser's own Esc also ends the presentation.
    let wasFull = false;
    const onChange = () => {
      const now = !!document.fullscreenElement;
      setFull(now);
      if (wasFull && !now) onClose();
      wasFull = now;
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [onClose]);

  useEffect(() => {
    const onKey = (e) => {
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go((i) => i + 1); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go((i) => i - 1); }
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(last);
      else if (e.key === "Escape") exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, exit, last]);

  // Each slide starts at the top.
  useEffect(() => { box.current?.querySelector(".ap-present-body")?.scrollTo?.(0, 0); }, [index]);

  const slide = slides[index];
  return (
    <div className="ap-present" ref={box} role="dialog" aria-modal="true" aria-label="Presentation">
      <div className="ap-present-head">
        <div className="min-w-0">
          <p className="ap-eyebrow">City College of Tagaytay · Academic Performance Monitoring System</p>
          <h1 className="ap-present-title">{slide.title}</h1>
          {slide.subtitle && <p className="ap-subtitle">{slide.subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {!full && (
            <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" onClick={fullscreen}><Maximize size={14} /> Full screen</button>
          )}
          <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" onClick={exit}><X size={14} /> Exit</button>
        </div>
      </div>

      <div className="ap-present-body">{slide.content}</div>

      <div className="ap-present-foot">
        <button type="button" className="ap-btn ap-btn-ghost" onClick={() => go((i) => i - 1)} disabled={index === 0}>
          <ChevronLeft size={18} /> Back
        </button>
        <div className="ap-present-dots" aria-label={`Slide ${index + 1} of ${slides.length}`}>
          {slides.map((s, i) => (
            <button key={i} type="button" aria-label={`Go to slide ${i + 1}: ${s.title}`} aria-current={i === index}
              className={i === index ? "on" : ""} onClick={() => go(i)} />
          ))}
          <span>{index + 1} / {slides.length}</span>
        </div>
        <button type="button" className="ap-btn ap-btn-primary" onClick={() => go((i) => i + 1)} disabled={index === last}>
          Next <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}