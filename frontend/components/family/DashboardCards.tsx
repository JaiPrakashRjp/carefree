"use client";

import type { CountryCode } from "libphonenumber-js";
import {
  AlarmClock, Check, HeartPulse, Loader2, MessageSquare, Pill, Plus, RefreshCw, Save, Settings, Trash2, Users,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { ConversationView } from "@/components/admin/ConversationView";
import { MedicineEditor } from "@/components/family/MedicineEditor";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { CountrySelect, PhoneInput, TimeZoneSelect } from "@/components/ui/PhoneInput";
import { TimePair } from "@/components/ui/TimePair";
import type { DoseOut, FamilyDetail, MessageOut, ParentDetail } from "@/lib/adminApi";
import { convertTime, countryForZone, formatHHMM } from "@/lib/countries";
import {
  changeFamilyPassword, fetchMyParentConversation, saveMyContacts, saveMyMedicines, updateMyFamily, updateMyParent,
} from "@/lib/familyApi";
import { uid } from "@/lib/id";
import type { MedicineForm, MedicineKind } from "@/lib/types";
import { isPhone } from "@/lib/validation";
import { EVENING_PRESETS, MORNING_PRESETS, TimePicker } from "@/components/ui/TimePicker";

interface CardProps {
  family: FamilyDetail;
  onSaved: (f: FamilyDetail) => void;
  onError: (err: unknown) => void;
}

function Card({ icon, title, sub, children, wide }: { icon: ReactNode; title: string; sub?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`card family-card ${wide ? "wide" : ""}`}>
      <div className="family-card-head">
        <span className="step-icon">{icon}</span>
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Save button with "Saved ✓" feedback. */
function useSave(onSaved: (f: FamilyDetail) => void, onError: (e: unknown) => void) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const run = async (work: () => Promise<FamilyDetail>) => {
    setBusy(true);
    setDone(false);
    try {
      onSaved(await work());
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };
  const button = (label = "Save changes", disabled = false) => (
    <button type="submit" className="btn btn-primary" disabled={busy || disabled}>
      {busy ? <Loader2 size={16} className="spin" /> : done ? <Check size={16} /> : <Save size={16} />}{" "}
      {done ? "Saved" : label}
    </button>
  );
  return { run, button };
}

const parentToday = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

// ── Today ──────────────────────────────────────────────────────

const STATUS: Record<ParentDetail["status"], { text: (n: string) => string; cls: string }> = {
  active: { text: () => "Daily check-ins are on", cls: "pill-green" },
  awaiting_consent: { text: (n) => `Waiting for ${n} to reply "Yes" on WhatsApp`, cls: "pill-orange" },
  stopped: { text: (n) => `${n} replied STOP, so messages are paused`, cls: "pill-orange" },
};

const DOSE: Record<DoseOut["status"], { text: string; cls: string }> = {
  taken: { text: "✅ Taken", cls: "pill-green" },
  not_yet: { text: "⏳ Not yet", cls: "pill-orange" },
  missed: { text: "❌ Missed", cls: "pill-red" },
  sent: { text: "❔ No answer yet", cls: "" },
};

export function TodayCard({ family, parent }: { family: FamilyDetail; parent: ParentDetail }) {
  const today = parentToday(parent.timezone);
  const check = parent.recent_checks.find((c) => c.check_date === today);
  const status = STATUS[parent.status];
  const lastReply = parent.last_inbound_at
    ? new Date(parent.last_inbound_at).toLocaleString("en-US", {
        timeZone: family.timezone, weekday: "short", hour: "numeric", minute: "2-digit",
      })
    : null;
  const todayAlerts = parent.alerts.filter(
    (a) => new Intl.DateTimeFormat("en-CA", { timeZone: parent.timezone }).format(new Date(a.created_at)) === today,
  );
  const upcoming = [...new Set(parent.medicines.flatMap((m) => m.times))]
    .sort()
    .filter((t) => !parent.today_doses.some((d) => d.dose_time === t));

  return (
    <Card icon={<HeartPulse size={20} />} title={`${parent.call_name} today`} sub={`Their date: ${today}`} wide>
      <div className="today-top">
        <span className={`pill ${status.cls}`}>{status.text(parent.call_name)}</span>
        <span className="sub-text">{lastReply ? `Last message from ${parent.call_name}: ${lastReply} (your time)` : "No reply yet"}</span>
      </div>

      {todayAlerts.map((a, i) => (
        <div key={i} className="notice error">🚨 {a.level}: {a.reason}</div>
      ))}

      {check && (
        <div className="kv-grid">
          <div className="kv"><span>Mood</span><strong>{check.mood ?? "–"}</strong></div>
          <div className="kv"><span>Sleep</span><strong>{check.sleep ?? "–"}</strong></div>
          <div className="kv"><span>Pain</span><strong>{check.pain ?? "None mentioned"}</strong></div>
        </div>
      )}

      <h3 className="mini-head">Medicines today</h3>
      {parent.today_doses.length === 0 && upcoming.length === 0 && <p className="sub-text">No medicines added.</p>}
      <ul className="dose-list">
        {parent.today_doses.map((d) => (
          <li key={d.dose_time}>
            <span className="dose-time">{formatHHMM(d.dose_time)}</span>
            <span className="dose-meds">{d.medicines.join(", ")}</span>
            <span className={`pill ${DOSE[d.status].cls}`}>{DOSE[d.status].text}</span>
          </li>
        ))}
        {upcoming.map((t) => (
          <li key={t} className="upcoming">
            <span className="dose-time">{formatHHMM(t)}</span>
            <span className="dose-meds">
              {parent.medicines.filter((m) => m.times.includes(t)).map((m) => m.name).join(", ")}
            </span>
            <span className="pill">🕒 Later today</span>
          </li>
        ))}
      </ul>
      {parent.timezone !== family.timezone && (
        <p className="sub-text">Times are {parent.call_name}&apos;s time. It is {convertTime(new Date().toLocaleTimeString("en-GB", { timeZone: parent.timezone, hour: "2-digit", minute: "2-digit" }), parent.timezone, family.timezone)} for you right now.</p>
      )}
    </Card>
  );
}

// ── Schedule (good morning + parent's time zone) ───────────────

export function ScheduleCard({ family, parent, onSaved, onError }: CardProps & { parent: ParentDetail }) {
  const [time, setTime] = useState(parent.checkin_time);
  const [country, setCountry] = useState<string>(countryForZone(parent.timezone) ?? "IN");
  const [tz, setTz] = useState(parent.timezone);
  useEffect(() => {
    setTime(parent.checkin_time);
    setTz(parent.timezone);
    setCountry(countryForZone(parent.timezone) ?? "IN");
  }, [parent.id, parent.checkin_time, parent.timezone]);
  const { run, button } = useSave(onSaved, onError);

  return (
    <Card icon={<AlarmClock size={20} />} title="Good morning message" sub={`A warm greeting to ${parent.call_name} every day.`}>
      <form className="family-form" onSubmit={(e) => { e.preventDefault(); run(() => updateMyParent(parent.id, { checkin_time: time, timezone: tz })); }}>
        <Field label={`Time (${parent.call_name}'s time)`}>
          <TimePicker value={time} onChange={setTime} presets={MORNING_PRESETS} />
        </Field>
        <Field label={`${parent.call_name} lives in`}>
          <CountrySelect value={country} onChange={(c: CountryCode) => setCountry(c)} />
        </Field>
        <Field label="Their time zone">
          <TimeZoneSelect country={country} value={tz} onChange={setTz} />
        </Field>
        <TimePair hhmm={time} parentTz={tz} childTz={family.timezone} parentName={parent.call_name} />
        {button()}
      </form>
    </Card>
  );
}

// ── Medicines ──────────────────────────────────────────────────

const toForm = (p: ParentDetail): MedicineForm[] =>
  p.medicines.map((m) => ({ key: uid(), name: m.name, kind: m.kind as MedicineKind, dose: m.dose ?? "", times: m.times, critical: m.critical }));

export function MedicinesCard({ family, parent, onSaved, onError }: CardProps & { parent: ParentDetail }) {
  const [meds, setMeds] = useState<MedicineForm[]>(() => toForm(parent));
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => setMeds(toForm(parent)), [parent.id, JSON.stringify(parent.medicines)]); // eslint-disable-line react-hooks/exhaustive-deps
  const { run, button } = useSave(onSaved, onError);

  const save = () => {
    const found: Record<string, string> = {};
    meds.forEach((m, i) => {
      if (!m.name.trim()) found[`medicines.${i}.times`] = "Give the medicine a name, or remove it";
      else if (m.times.filter(Boolean).length === 0) found[`medicines.${i}.times`] = "Add at least one time";
      else if (new Set(m.times).size !== m.times.length) found[`medicines.${i}.times`] = "The same time is added twice";
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    run(() =>
      saveMyMedicines(parent.id, meds.map((m) => ({ name: m.name.trim(), kind: m.kind, dose: m.dose.trim(), times: m.times.filter(Boolean), critical: m.critical }))),
    );
  };

  return (
    <Card icon={<Pill size={20} />} title="Medicines" sub={`A reminder at each time, ${parent.call_name}'s time. One more after 30 minutes if not taken.`} wide>
      <form className="family-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <MedicineEditor
          medicines={meds}
          onChange={setMeds}
          parentTz={parent.timezone}
          childTz={family.timezone}
          parentName={parent.call_name}
          errors={errors}
        />
        {button("Save medicines")}
      </form>
    </Card>
  );
}

// ── Emergency contacts ─────────────────────────────────────────

interface ContactRow { key: string; name: string; phone: string; relation: string; near_parent: boolean; consent_status?: string }
const CONSENT: Record<string, { text: string; cls: string }> = {
  accepted: { text: "Accepted", cls: "pill-green" },
  pending: { text: "Invite sent", cls: "pill-orange" },
};

export function ContactsCard({ family, onSaved, onError }: CardProps) {
  const fromFamily = () =>
    family.contacts.map((c) => ({ key: uid(), name: c.name, phone: c.phone, relation: c.relation ?? "", near_parent: c.near_parent, consent_status: c.consent_status }));
  const [rows, setRows] = useState<ContactRow[]>(fromFamily);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => setRows(fromFamily()), [JSON.stringify(family.contacts)]); // eslint-disable-line react-hooks/exhaustive-deps
  const { run, button } = useSave(onSaved, onError);
  const patch = (key: string, c: Partial<ContactRow>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...c } : r)));

  const save = () => {
    const found: Record<string, string> = {};
    rows.forEach((r, i) => {
      if (r.name.trim().length < 2) found[`${i}.name`] = "Name is required";
      if (!isPhone(r.phone)) found[`${i}.phone`] = "Enter a valid number for the selected country";
    });
    if (new Set(rows.map((r) => r.phone)).size !== rows.length) found["dup"] = "Each contact needs a different number";
    setErrors(found);
    if (Object.keys(found).length) return;
    run(() => saveMyContacts(rows.map((r) => ({ name: r.name.trim(), phone: r.phone, relation: r.relation.trim() || null, near_parent: r.near_parent }))));
  };

  return (
    <Card icon={<Users size={20} />} title="Emergency contacts" sub="Alerted in this order if you don't respond. New contacts get a WhatsApp invite to accept.">
      <form className="family-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {rows.map((r, i) => (
          <div key={r.key} className="row-card">
            <div className="row-top">
              <strong>{i + 1}.</strong>
              {r.consent_status && CONSENT[r.consent_status] && <span className={`pill ${CONSENT[r.consent_status].cls}`}>{CONSENT[r.consent_status].text}</span>}
              {rows.length > 1 && (
                <button type="button" className="icon-btn" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label="Remove contact">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <Field label="Name" error={errors[`${i}.name`]}>
              <Input value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} invalid={!!errors[`${i}.name`]} />
            </Field>
            <Field label="WhatsApp / phone" error={errors[`${i}.phone`]}>
              <PhoneInput value={r.phone} onChange={(v) => patch(r.key, { phone: v, consent_status: undefined })} invalid={!!errors[`${i}.phone`]} />
            </Field>
            <label className="toggle">
              <input type="checkbox" checked={r.near_parent} onChange={(e) => patch(r.key, { near_parent: e.target.checked })} />
              Lives near my parent
            </label>
          </div>
        ))}
        {errors.dup && <div className="notice error">{errors.dup}</div>}
        {rows.length < 5 && (
          <button type="button" className="add-btn" onClick={() => setRows([...rows, { key: uid(), name: "", phone: "", relation: "", near_parent: false }])}>
            <Plus size={18} /> Add contact
          </button>
        )}
        {button("Save contacts")}
      </form>
    </Card>
  );
}

// ── Your settings ──────────────────────────────────────────────

export function MySettingsCard({ family, onSaved, onError }: CardProps) {
  const [summary, setSummary] = useState(family.summary_time);
  const [country, setCountry] = useState<string>(countryForZone(family.timezone) ?? "IN");
  const [tz, setTz] = useState(family.timezone);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { run, button } = useSave(onSaved, onError);

  return (
    <Card icon={<Settings size={20} />} title="Your settings" sub={family.email ?? undefined}>
      <form className="family-form" onSubmit={(e) => { e.preventDefault(); run(() => updateMyFamily({ summary_time: summary, timezone: tz })); }}>
        <Field label="Daily summary time (your time)">
          <TimePicker value={summary} onChange={setSummary} presets={EVENING_PRESETS} />
        </Field>
        <Field label="You live in">
          <CountrySelect value={country} onChange={(c: CountryCode) => setCountry(c)} />
        </Field>
        <Field label="Your time zone">
          <TimeZoneSelect country={country} value={tz} onChange={setTz} />
        </Field>
        {button()}
      </form>

      <form
        className="family-form pw-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setPwMsg(null);
          if (pw.next.length < 8) return setPwMsg({ ok: false, text: "New password needs at least 8 characters" });
          try {
            await changeFamilyPassword(pw.current, pw.next);
            setPw({ current: "", next: "" });
            setPwMsg({ ok: true, text: "Password changed" });
          } catch (err) {
            setPwMsg({ ok: false, text: err instanceof Error ? err.message : "Could not change password" });
          }
        }}
      >
        <h3 className="mini-head">Change password</h3>
        <Field label="Current password">
          <PasswordInput autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
        </Field>
        <Field label="New password">
          <PasswordInput autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required minLength={8} />
        </Field>
        {pwMsg && <div className={`notice ${pwMsg.ok ? "sage" : "error"}`}>{pwMsg.text}</div>}
        <button type="submit" className="btn btn-soft">Change password</button>
      </form>
    </Card>
  );
}

// ── Recent messages ────────────────────────────────────────────

export function MessagesCard({ parent, onError }: { parent: ParentDetail; onError: (e: unknown) => void }) {
  const [messages, setMessages] = useState<MessageOut[] | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => {
    setBusy(true);
    fetchMyParentConversation(parent.id)
      .then((c) => setMessages(c.messages))
      .catch(onError)
      .finally(() => setBusy(false));
  };
  useEffect(load, [parent.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Card icon={<MessageSquare size={20} />} title="Recent messages" sub={`What ${parent.call_name} said and what ParentVox replied.`} wide>
      <button type="button" className="btn btn-soft btn-sm refresh" onClick={load} disabled={busy}>
        <RefreshCw size={14} className={busy ? "spin" : ""} /> Refresh
      </button>
      <div className="family-convo">
        {messages === null ? <Loader2 className="spin" /> : messages.length === 0 ? <p className="sub-text">No messages yet.</p> : <ConversationView messages={messages} />}
      </div>
    </Card>
  );
}

