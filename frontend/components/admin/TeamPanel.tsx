"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Loader2, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Field, Input, PasswordInput, Select } from "@/components/ui/Field";
import { createUser, listUsers, type Role, ROLE_LABEL, type StaffUser, updateUser } from "@/lib/auth";

const ROLE_OPTIONS = ["Admin", "Super admin"];
const toRole = (label: string): Role => (label === "Super admin" ? "super_admin" : "admin");

/** Super admin only: list team members, add new ones, change role, enable / disable. */
export function TeamPanel({ me, onAuthError }: { me: StaffUser; onAuthError: (e: unknown) => void }) {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ name: "", email: "", password: "", role: "Admin" });

  const load = useCallback(async () => {
    try {
      setUsers(await listUsers());
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "Could not load team");
    }
  }, [onAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
      return true;
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="team">
      <div className="team-head">
        <div>
          <h2>Team</h2>
          <p>Super admins can manage the team. Admins can view families and conversations.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding((v) => !v)}>
          <UserPlus size={16} /> Add member
        </button>
      </div>

      {error && <div className="notice error">{error}</div>}

      <AnimatePresence>
        {adding && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="card add-user"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await run(() => createUser({ ...draft, role: toRole(draft.role) }));
              if (ok) {
                setDraft({ name: "", email: "", password: "", role: "Admin" });
                setAdding(false);
              }
            }}
          >
            <div className="grid-2">
              <Field label="Name">
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required minLength={2} />
              </Field>
              <Field label="Email">
                <Input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} required />
              </Field>
              <Field label="Temporary password" hint="At least 8 characters. Ask them to change it after logging in.">
                <PasswordInput

                  autoComplete="new-password"
                  value={draft.password}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                  required
                  minLength={8}
                />
              </Field>
              <Field label="Role">
                <Select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} options={ROLE_OPTIONS} />
              </Field>
            </div>
            <button className="btn btn-primary" type="submit" disabled={busy} style={{ justifySelf: "start" }}>
              {busy && <Loader2 size={16} className="spin" />} Create member
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="card table-card">
        <table className="table table-stack">
          <thead>
            <tr>
              <th>Member</th>
              <th>Role</th>
              <th>Last login</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isMe = u.id === me.id;
              return (
                <tr key={u.id}>
                  <td data-label="Member">
                    <strong>{u.name}</strong> {isMe && <span className="pill pill-sage">You</span>}
                    <div className="sub-text">{u.email}</div>
                  </td>
                  <td data-label="Role">
                    <select
                      className="select select-sm"
                      value={ROLE_LABEL[u.role]}
                      disabled={busy}
                      onChange={(e) => run(() => updateUser(u.id, { role: toRole(e.target.value) }))}
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td className="sub-text" data-label="Last login">{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : "Never"}</td>
                  <td data-label="Status">
                    <button
                      className={`pill ${u.is_active ? "pill-green" : "pill-orange"} pill-btn`}
                      disabled={busy || isMe}
                      title={isMe ? "You cannot disable yourself" : u.is_active ? "Click to disable" : "Click to enable"}
                      onClick={() => run(() => updateUser(u.id, { is_active: !u.is_active }))}
                    >
                      {u.is_active ? "Active" : "Disabled"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
