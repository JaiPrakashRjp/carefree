"use client";

import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Loader2, Mic, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { fetchAllMessages, type FamilyOut, type MessageRow } from "@/lib/adminApi";
import { inr, usd } from "@/lib/money";

const PARTY_LABEL = { parent: "Parent", child: "Child", contact: "Emergency contact" } as const;
const STATUS_PILL: Record<string, string> = {
  received: "pill-sage", sent: "pill-sage", delivered: "pill-green", read: "pill-green", failed: "pill-red",
};

const time = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Today in India time (the backend's day boundary), for the date picker's max. */
const istToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** Team dashboard: every WhatsApp message across all families in one table, newest first. Tap a row to open it. */
export function AllMessagesPanel({
  families, onOpen, onAuthError,
}: {
  families: FamilyOut[];
  onOpen: (m: MessageRow) => void;
  onAuthError: (e: unknown) => void;
}) {
  const [familyId, setFamilyId] = useState("");
  const [parentId, setParentId] = useState("");
  const [direction, setDirection] = useState("");
  const [day, setDay] = useState("");
  const [rows, setRows] = useState<MessageRow[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = { family_id: familyId, parent_id: parentId, direction, day };
  const parents = families.find((f) => f.id === familyId)?.parents ?? [];

  const fail = useCallback(
    (e: unknown) => {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "Something went wrong");
    },
    [onAuthError],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetchAllMessages({ family_id: familyId, parent_id: parentId, direction, day });
      setRows(r.messages);
      setHasMore(r.has_more);
    } catch (e) {
      fail(e);
    } finally {
      setLoading(false);
    }
  }, [familyId, parentId, direction, day, fail]);

  useEffect(() => {
    load();
  }, [load]);

  const more = async () => {
    try {
      const r = await fetchAllMessages({ ...query, offset: rows.length });
      setRows([...rows, ...r.messages]);
      setHasMore(r.has_more);
    } catch (e) {
      fail(e);
    }
  };

  const filtered = familyId || parentId || direction || day;

  return (
    <div className="allmsg">
      <div className="allmsg-filters">
        <select className="select select-sm" aria-label="Family" value={familyId} onChange={(e) => { setFamilyId(e.target.value); setParentId(""); }}>
          <option value="">All families</option>
          {families.map((f) => (
            <option key={f.id} value={f.id}>{f.child_name} ({f.country})</option>
          ))}
        </select>
        <select className="select select-sm" aria-label="Parent" value={parentId} onChange={(e) => setParentId(e.target.value)} disabled={!familyId}>
          <option value="">{familyId ? "All parents" : "Pick a family first"}</option>
          {parents.map((p) => (
            <option key={p.id} value={p.id}>{p.call_name}</option>
          ))}
        </select>
        <select className="select select-sm" aria-label="Direction" value={direction} onChange={(e) => setDirection(e.target.value)}>
          <option value="">Received and sent</option>
          <option value="inbound">Received only</option>
          <option value="outbound">Sent by ParentVox only</option>
        </select>
        <input className="select select-sm allmsg-day" type="date" aria-label="Day" value={day} max={istToday()} onChange={(e) => setDay(e.target.value)} />
        {filtered && (
          <button className="btn btn-ghost btn-sm" onClick={() => { setFamilyId(""); setParentId(""); setDirection(""); setDay(""); }}>
            Clear filters
          </button>
        )}
        <button className="btn btn-soft allmsg-refresh" onClick={load} disabled={loading}>
          <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh
        </button>
      </div>
      {error && <div className="notice error">{error}</div>}

      <section className="card table-card">
        {loading && rows.length === 0 ? (
          <div className="allmsg-empty"><Loader2 className="spin" /></div>
        ) : rows.length === 0 ? (
          <p className="allmsg-empty">No messages{filtered ? " for these filters" : " yet"}.</p>
        ) : (
          <table className="table allmsg-table">
            <thead>
              <tr>
                <th>When</th><th>Family</th><th>Parent</th><th>Who</th><th>Kind</th><th>Message</th><th>Status</th><th>AI cost</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const inbound = m.direction === "inbound";
                const aiUsd = (m.ai_calls ?? []).reduce((s, c) => s + c.cost_usd, 0);
                const aiInr = (m.ai_calls ?? []).reduce((s, c) => s + c.cost_inr, 0);
                return (
                  <tr key={m.id} className="click" onClick={() => onOpen(m)} title="Open this conversation">
                    <td className="nowrap">{time(m.created_at)}</td>
                    <td className="nowrap">{m.family_name}</td>
                    <td className="nowrap">{m.parent_name ?? <span className="muted-cell">–</span>}</td>
                    <td className="nowrap">
                      <span className={`allmsg-dir ${inbound ? "in" : "out"}`}>
                        {inbound ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                        {inbound ? PARTY_LABEL[m.party] : `To ${PARTY_LABEL[m.party].toLowerCase()}`}
                      </span>
                    </td>
                    <td className="nowrap">
                      {m.kind === "voice" ? <span className="allmsg-kind"><Mic size={12} /> voice</span> : m.kind}
                    </td>
                    <td>
                      <div className="allmsg-text" title={m.transcript ?? m.content ?? undefined}>
                        {m.transcript ? <>“{m.transcript}”</> : m.content || <span className="muted-cell">(no text)</span>}
                      </div>
                    </td>
                    <td className="nowrap">
                      <span className={`pill ${STATUS_PILL[m.status] ?? "pill-sage"}`} title={m.error ?? undefined}>
                        {m.status === "failed" && <AlertTriangle size={11} />} {m.status}
                      </span>
                    </td>
                    <td className="nowrap">
                      {aiUsd > 0 ? <><strong>{inr(aiInr)}</strong> <small>{usd(aiUsd)}</small></> : <span className="muted-cell">–</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {hasMore && (
          <button className="add-btn usage-more" onClick={more}>
            Load more
          </button>
        )}
      </section>
    </div>
  );
}
