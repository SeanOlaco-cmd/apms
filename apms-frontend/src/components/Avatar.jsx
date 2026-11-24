import { useEffect, useState } from "react";
import api from "../api/axios";

const ROLE_INITIALS = { department_head: "DH", dean: "DN", vpaa: "VP", president: "PR", system_admin: "SA" };

// Uploaded pictures live on the backend's public disk at /storage/<path>.
function avatarUrl(path) {
  if (!path) return null;
  const base = (api.defaults.baseURL || "").replace(/\/api\/?$/, "");
  return `${base}/storage/${path}`;
}

export default function Avatar({ user, size = 36 }) {
  const url = avatarUrl(user?.avatar_path);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);

  const style = { width: size, height: size, fontSize: size * 0.38 };
  if (url && !broken) {
    return <img src={url} alt="" style={style} onError={() => setBroken(true)} className="rounded-full object-cover shrink-0" />;
  }
  return (
    <div style={style} className="rounded-xl bg-[var(--crimson)] flex items-center justify-center text-white font-bold shrink-0">
      {ROLE_INITIALS[user?.role] ?? user?.name?.slice(0, 2).toUpperCase()}
    </div>
  );
}