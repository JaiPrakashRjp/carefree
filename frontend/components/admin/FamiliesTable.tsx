"use client";

import { RefreshCw, Search, Trash2, Users } from "lucide-react";
import { useState } from "react";
import type { FamilyOut, ParentBrief } from "@/lib/adminApi";

const STATUS_PILL = { active: "pill-green", awaiting_consent: "pill-orange", stopped: "pill-sage" } as const;
const STATUS_TEXT = { active: "Active", awaiting_consent: "Awaiting consent", stopped: "Stopped" } as const;

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;

const joined = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Team dashboard: the sidebar's family list as a table. Tap a parent to open their conversation, or a family for everything. */
export function FamiliesTable({
  families, onOpenFamily, onOpenParent, onRefresh, canDelete = false, onDeleteFamily, onDeleteParent,
}: {
  families: FamilyOut[];
  onOpenFamily: (familyId: string) => void;
  onOpenParent: (parentId: string) => void;
  onRefresh: () => void;
  /** Super admin only: show delete buttons. */
  canDelete?: boolean;
  onDeleteFamily?: (f: FamilyOut) => void;
  onDeleteParent?: (f: FamilyOut, p: ParentBrief) => void;
}) {
  const del = (label: string, run: () => void) => (
    <button
      type="button"
      className="ftable-del"
      title={label}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation(); // don't open the conversation
        run();
      }}
    >
      <Trash2 size={15} />
    </button>
  );
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? families.filter((f) =>
        [f.child_name, f.whatsapp, f.country, ...f.parents.flatMap((p) => [p.name, p.call_name, p.whatsapp, p.language])]
          .some((s) => s?.toLowerCase().includes(needle)),
      )
    : families;

  return (
    <div className="ftable">
      <div className="ftable-bar">
        <label className="ftable-search">
          <Search size={15} />
          <input className="input" placeholder="Search family, parent, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="btn btn-soft" onClick={onRefresh}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <section className="card table-card">
        {shown.length === 0 ? (
          <p className="ftable-empty">{families.length ? "No family matches that search." : "No sign-ups yet."}</p>
        ) : (
          <table className="table ftable-table">
            <thead>
              <tr>
                <th>Family</th><th>Parent</th><th>Language</th><th>Parent WhatsApp</th><th>Status</th><th>Last reply</th>
                {canDelete && <th aria-label="Delete" />}
              </tr>
            </thead>
            <tbody>
              {shown.map((f) => {
                const familyCell = (
                  <td rowSpan={Math.max(f.parents.length, 1)} className="ftable-family" onClick={() => onOpenFamily(f.id)} title="Open the whole family's conversation">
                    <span className="ftable-fname">
                      <Users size={14} /> {f.child_name}
                      {canDelete && onDeleteFamily && del(`Delete ${f.child_name}'s whole family`, () => onDeleteFamily(f))}
                    </span>
                    <small>{f.relation} · {f.country}</small>
                    <small>{f.whatsapp} · joined {joined(f.created_at)}</small>
                  </td>
                );
                if (f.parents.length === 0) {
                  return (
                    <tr key={f.id} className="ftable-first">
                      {familyCell}
                      <td colSpan={canDelete ? 6 : 5} className="muted-cell">No parent added</td>
                    </tr>
                  );
                }
                return f.parents.map((p, i) => {
                  const open = () => onOpenParent(p.id);
                  return (
                    <tr key={p.id} className={`click ${i === 0 ? "ftable-first" : ""}`} title={`Open ${p.call_name}'s conversation`}>
                      {i === 0 && familyCell}
                      <td onClick={open}>
                        <strong>{p.call_name}</strong>
                        {p.name !== p.call_name && <small className="ftable-sub">{p.name}</small>}
                      </td>
                      <td onClick={open}>{p.language}</td>
                      <td className="nowrap" onClick={open}>{p.whatsapp}</td>
                      <td className="nowrap" onClick={open}>
                        <span className={`pill ${STATUS_PILL[p.status]}`}>{STATUS_TEXT[p.status]}</span>
                      </td>
                      <td className="nowrap" onClick={open}>
                        {when(p.last_inbound_at) ?? <span className="muted-cell">Never</span>}
                      </td>
                      {canDelete && <td className="ftable-del-cell">{onDeleteParent && del(`Delete ${p.call_name}`, () => onDeleteParent(f, p))}</td>}
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
