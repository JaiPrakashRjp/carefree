"use client";

import { Loader2, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { fetchUsage, fetchUsageCalls, type UsageCall, type UsageGroup, type UsageReport } from "@/lib/adminApi";
import { dayLabel } from "@/lib/days";
import { inr, PURPOSE_LABEL, secs, tokens, usd } from "@/lib/money";

/** YYYY-MM-DD in India time (the backend's day boundary), `back` days ago. */
const istDay = (back = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - back * 86_400_000));

const RANGES = [
  { id: "today", label: "Today", start: () => istDay(), end: () => istDay() },
  { id: "yesterday", label: "Yesterday", start: () => istDay(1), end: () => istDay(1) },
  { id: "7", label: "7 days", start: () => istDay(6), end: () => istDay() },
  { id: "30", label: "30 days", start: () => istDay(29), end: () => istDay() },
  { id: "90", label: "90 days", start: () => istDay(89), end: () => istDay() },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

const time = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Team dashboard: what Gemini costs. Per day, per family / parent, per model, and every single call. */
export function UsagePanel({ onAuthError }: { onAuthError: (e: unknown) => void }) {
  const [range, setRange] = useState<RangeId>("30");
  const [report, setReport] = useState<UsageReport | null>(null);
  const [calls, setCalls] = useState<UsageCall[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [day, setDay] = useState<string | null>(null); // a day picked in the daily table
  const [parent, setParent] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const r = RANGES.find((x) => x.id === range)!;
  const start = r.start();
  const end = r.end();
  const callStart = day ?? start;
  const callEnd = day ?? end;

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
      const [rep, c] = await Promise.all([
        fetchUsage(start, end),
        fetchUsageCalls({ start: callStart, end: callEnd, parent_id: parent?.id }),
      ]);
      setReport(rep);
      setCalls(c.calls);
      setHasMore(c.has_more);
    } catch (e) {
      fail(e);
    } finally {
      setLoading(false);
    }
  }, [start, end, callStart, callEnd, parent, fail]);

  useEffect(() => {
    load();
  }, [load]);

  const more = async () => {
    try {
      const c = await fetchUsageCalls({ start: callStart, end: callEnd, parent_id: parent?.id, offset: calls.length });
      setCalls([...calls, ...c.calls]);
      setHasMore(c.has_more);
    } catch (e) {
      fail(e);
    }
  };

  const pickRange = (id: RangeId) => {
    setRange(id);
    setDay(null);
  };

  if (!report) {
    return error ? <div className="notice error">{error}</div> : <Loader2 className="spin" />;
  }

  const t = report.totals;
  const nDays = Math.round((Date.parse(report.end) - Date.parse(report.start)) / 86_400_000) + 1;
  const maxDay = Math.max(...report.days.map((d) => d.cost_usd), 0);

  return (
    <div className="usage">
      <div className="usage-bar">
        <div className="seg">
          {RANGES.map((x) => (
            <button key={x.id} className={range === x.id ? "on" : ""} onClick={() => pickRange(x.id)}>
              {x.label}
            </button>
          ))}
        </div>
        <span className="usage-rate" title={report.rate_source === "fixed" ? "Live rate not available right now" : `Source: ${report.rate_source}`}>
          $1 = ₹{report.usd_to_inr.toFixed(2)}
          {report.rate_updated_at ? (
            <> · <span className="live-dot" /> live, updated {new Date(report.rate_updated_at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</>
          ) : (
            " · fixed rate"
          )}
        </span>
        <button className="btn btn-soft" onClick={load} disabled={loading}>
          <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh
        </button>
      </div>
      {error && <div className="notice error">{error}</div>}

      <div className="usage-stats">
        <div className="card usage-stat usage-stat-main">
          <span className="stat-label">Spent{range === "today" ? " today" : range === "yesterday" ? " yesterday" : ` in ${nDays} days`}</span>
          <strong className="stat-value">{usd(t.cost_usd)}</strong>
          <span className="usage-inr">{inr(t.cost_inr)}</span>
        </div>
        <div className="card usage-stat">
          <span className="stat-label">Average per day</span>
          <strong className="stat-value">{usd(t.cost_usd / nDays)}</strong>
          <span className="usage-inr">{inr(t.cost_inr / nDays)}</span>
        </div>
        <div className="card usage-stat">
          <span className="stat-label">AI calls</span>
          <strong className="stat-value">{tokens(t.calls)}</strong>
          <span className="usage-inr">{t.calls ? `${usd(t.cost_usd / t.calls)} each` : "–"}</span>
        </div>
        <div className="card usage-stat">
          <span className="stat-label">Input tokens</span>
          <strong className="stat-value">{tokens(t.in_tokens)}</strong>
        </div>
        <div className="card usage-stat">
          <span className="stat-label">Output tokens</span>
          <strong className="stat-value">{tokens(t.out_tokens)}</strong>
        </div>
      </div>

      <div className="usage-grid">
        <section className="card table-card">
          <h3 className="usage-h">Each day</h3>
          {report.days.length === 0 ? (
            <p className="usage-empty">No AI calls in this period.</p>
          ) : (
            <table className="table usage-table">
              <thead>
                <tr><th>Day</th><th>Calls</th><th>In</th><th>Out</th><th>Cost</th></tr>
              </thead>
              <tbody>
                {report.days.map((d) => (
                  <tr key={d.day} className={`click ${day === d.day ? "on" : ""}`} onClick={() => setDay(day === d.day ? null : d.day)}>
                    <td>{dayLabel(d.day)}</td>
                    <td>{tokens(d.calls)}</td>
                    <td>{tokens(d.in_tokens)}</td>
                    <td>{tokens(d.out_tokens)}</td>
                    <td className="usage-cost">
                      <span className="usage-spark" style={{ width: `${maxDay ? (d.cost_usd / maxDay) * 100 : 0}%` }} />
                      <strong>{usd(d.cost_usd)}</strong> <small>{inr(d.cost_inr)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card table-card">
          <h3 className="usage-h">Each family / parent</h3>
          {report.parents.length === 0 ? (
            <p className="usage-empty">No AI calls in this period.</p>
          ) : (
            <table className="table usage-table">
              <thead>
                <tr><th>Family → Parent</th><th>Calls</th><th>In</th><th>Out</th><th>Cost</th></tr>
              </thead>
              <tbody>
                {report.parents.map((p) => {
                  const id = p.parent_id ?? "";
                  const on = parent?.id === id && !!id;
                  return (
                    <tr
                      key={`${p.family_id}-${p.parent_id}`}
                      className={`${id ? "click" : ""} ${on ? "on" : ""}`}
                      onClick={() => id && setParent(on ? null : { id, name: p.parent_name })}
                    >
                      <td>
                        {p.parent_id ? <>{p.family_name} → <strong>{p.parent_name}</strong></> : <span className="muted-cell">Not linked to a parent</span>}
                      </td>
                      <td>{tokens(p.calls)}</td>
                      <td>{tokens(p.in_tokens)}</td>
                      <td>{tokens(p.out_tokens)}</td>
                      <td className="usage-cost-plain">
                        <strong>{usd(p.cost_usd)}</strong> <small>{inr(p.cost_inr)}</small>
                        <small className="usage-perday">≈ {inr(p.cost_inr / nDays)}/day</small>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <GroupTable title="Each AI model" rows={report.models} code />
        <GroupTable title="What it was for" rows={report.purposes} label={(k) => PURPOSE_LABEL[k] ?? k} />
      </div>

      <section className="card table-card usage-calls">
        <div className="usage-calls-head">
          <h3 className="usage-h">Every AI call</h3>
          {day && (
            <button className="chip-x" onClick={() => setDay(null)}>
              {dayLabel(day)} <X size={12} />
            </button>
          )}
          {parent && (
            <button className="chip-x" onClick={() => setParent(null)}>
              {parent.name} <X size={12} />
            </button>
          )}
          {!day && !parent && <span className="usage-hint">Tap a day or a parent above to filter</span>}
        </div>
        {calls.length === 0 ? (
          <p className="usage-empty">No AI calls here.</p>
        ) : (
          <table className="table usage-table">
            <thead>
              <tr>
                <th>When</th><th>Family → Parent</th><th>For</th><th>Model</th><th>In</th><th>Out</th><th>Time</th><th>Cost</th><th>Message sent</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((c) => (
                <tr key={c.id}>
                  <td className="nowrap">{time(c.created_at)}</td>
                  <td>{c.parent_name ? <>{c.family_name} → <strong>{c.parent_name}</strong></> : <span className="muted-cell">–</span>}</td>
                  <td className="nowrap">{PURPOSE_LABEL[c.purpose] ?? c.purpose}</td>
                  <td><code className="usage-model">{c.model}</code></td>
                  <td className="nowrap">
                    {tokens(c.text_in_tokens + c.audio_in_tokens)}
                    {c.audio_in_tokens > 0 && <small className="usage-sub">{tokens(c.audio_in_tokens)} voice</small>}
                  </td>
                  <td className="nowrap">
                    {tokens(c.out_tokens)}
                    {c.thinking_tokens > 0 && <small className="usage-sub">{tokens(c.thinking_tokens)} thinking</small>}
                  </td>
                  <td className="nowrap">{secs(c.duration_ms)}</td>
                  <td className="nowrap"><strong>{usd(c.cost_usd)}</strong> <small>{inr(c.cost_inr)}</small></td>
                  <td className="usage-msg">{c.message_text || <span className="muted-cell">–</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {hasMore && (
          <button className="add-btn usage-more" onClick={more}>
            Load more
          </button>
        )}
      </section>
      <p className="usage-note">
        Costs are estimated from Google&apos;s published Gemini prices per model (kept in <code>backend/app/pricing.py</code>).
        Rupees use the dollar rate on the day of each call, updated automatically. Your Google billing page is the final word.
      </p>
    </div>
  );
}

function GroupTable({ title, rows, label, code }: { title: string; rows: UsageGroup[]; label?: (k: string) => string; code?: boolean }) {
  return (
    <section className="card table-card">
      <h3 className="usage-h">{title}</h3>
      {rows.length === 0 ? (
        <p className="usage-empty">No AI calls in this period.</p>
      ) : (
        <table className="table usage-table">
          <thead>
            <tr><th>{code ? "Model" : "Used for"}</th><th>Calls</th><th>In</th><th>Out</th><th>Cost</th></tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.key}>
                <td>{code ? <code className="usage-model">{g.key}</code> : label ? label(g.key) : g.key}</td>
                <td>{tokens(g.calls)}</td>
                <td>{tokens(g.in_tokens)}</td>
                <td>{tokens(g.out_tokens)}</td>
                <td className="usage-cost-plain"><strong>{usd(g.cost_usd)}</strong> <small>{inr(g.cost_inr)}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
