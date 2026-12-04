import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { PASSWORD_MAX } from "../lib/account";

// A password box with an eye button to show or hide what was typed.
// `icon` adds the lock on the left (login page style).
export default function PasswordInput({ value, onChange, icon = false, className = "", ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className={`${icon ? "ap-input-icon" : "ap-input-eye"} ${className}`}>
      {icon && <LockKeyhole size={17} aria-hidden="true" />}
      <input className="ap-input" type={show ? "text" : "password"} maxLength={PASSWORD_MAX}
        value={value} onChange={onChange} style={{ paddingRight: "2.8rem" }} {...rest} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show} title={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}
