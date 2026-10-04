"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Field, Input } from "@/components/ui/Field";
import { changePassword } from "@/lib/auth";

export function ChangePassword({ onAuthError }: { onAuthError: (e: unknown) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <form
      className="card change-pw"
      onSubmit={async (e) => {
        e.preventDefault();
        if (next !== confirm) return setMessage({ ok: false, text: "New passwords do not match" });
        setBusy(true);
        setMessage(null);
        try {
          await changePassword(current, next);
          setMessage({ ok: true, text: "Password changed." });
          setCurrent("");
          setNext("");
          setConfirm("");
        } catch (err) {
          onAuthError(err);
          setMessage({ ok: false, text: err instanceof Error ? err.message : "Could not change password" });
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Change your password</h2>
      <Field label="Current password">
        <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </Field>
      <Field label="New password" hint="At least 8 characters. Longer is better.">
        <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
      </Field>
      <Field label="Confirm new password">
        <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} />
      </Field>
      {message && <div className={`notice ${message.ok ? "sage" : "error"}`}>{message.text}</div>}
      <button className="btn btn-primary" type="submit" disabled={busy} style={{ justifySelf: "start" }}>
        {busy && <Loader2 size={16} className="spin" />} Update password
      </button>
    </form>
  );
}
