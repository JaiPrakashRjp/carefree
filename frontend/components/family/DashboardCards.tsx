"use client";

import type { CountryCode } from "libphonenumber-js";
import { AlarmClock, Check, Loader2, MessageSquare, Plus, RefreshCw, Save, Trash2, Users } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { ConversationView } from "@/components/admin/ConversationView";
import type { FamilyTab } from "@/components/family/FamilyDashboard";
import { MedicineEditor } from "@/components/family/MedicineEditor";
import { Field, Input, PasswordInput, Textarea } from "@/components/ui/Field";
import { CONDITIONS, LANGUAGE_NATIVE, LANGUAGES, LIVES_WITH, RELATIONS } from "@/lib/constants";
import { CountrySelect, PhoneInput, TimeZoneSelect } from "@/components/ui/PhoneInput";
import { TimePair } from "@/components/ui/TimePair";
import { ConvoCalendar } from "@/components/family/ConvoCalendar";
import type { ConversationDay, DoseOut, FamilyDetail, MessageOut, ParentDetail } from "@/lib/adminApi";
import { convertTime, countryForZone, formatHHMM } from "@/lib/countries";
import { dayLabel } from "@/lib/days";
import {
  changeFamilyPassword, fetchMyParentConversation, removeMyParent, fetchMyParentDays, saveMyContacts, saveMyMedicines, updateMyFamily,
  updateMyParent,
} from "@/lib/familyApi";
import { uid } from "@/lib/id";
import type { Condition, LivesWith, MedicineForm, MedicineKind } from "@/lib/types";
import { isPhone } from "@/lib/validation";
import { activeOn, courseError, FOOD_TEXT, medicineFromOut, medicineToInput } from "@/lib/medicines";
import { EVENING_PRESETS, MORNING_PRESETS, TimePicker } from "@/components/ui/TimePicker";

interface CardProps {
  family: FamilyDetail;
  onSaved: (f: FamilyDetail) => void;
  onError: (err: unknown) => void;
}

/** A section's content box. Its title and description are shown in the page header (FamilyDashboard). */
function Card({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return <section className={`card family-card ${narrow ? "fam-narrow" : ""}`}>{children}</section>;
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

const isoDay = (tz: string, at: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(at));

/** "2026-10-12" → "Mon 12" */
const shortDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const day = new Date(y, m - 1, d);
  return `${day.toLocaleDateString("en-US", { weekday: "short" })} ${d}`;
};

const BANNER: Record<ParentDetail["status"], { cls: string; icon: string }> = {
  active: { cls: "ov-ok", icon: "💚" },
  awaiting_consent: { cls: "ov-wait", icon: "⏳" },
  stopped: { cls: "ov-wait", icon: "⏸️" },
};

/** Today's numbers for one parent, shared by the at-a-glance cards and the full overview. */
function todayOf(parent: ParentDetail) {
  const today = parentToday(parent.timezone);
  const check = parent.recent_checks.find((c) => c.check_date === today);
  const meds = parent.medicines.filter((m) => activeOn(m, today)); // skip courses not started yet or finished
  const upcoming = [...new Set(meds.flatMap((m) => m.times))]
    .sort()
    .filter((t) => !parent.today_doses.some((d) => d.dose_time === t));
  const totalDoses = parent.today_doses.length + upcoming.length;
  const taken = parent.today_doses.filter((d) => d.status === "taken").length;
  const alerts = parent.alerts.filter((a) => isoDay(parent.timezone, a.created_at) === today);
  return { check, meds, upcoming, totalDoses, taken, alerts };
}

/** Families with more than one parent: everyone's day side by side. Tap a card for that parent's full overview. */
export function ParentsAtAGlance({ family, selectedId, onSelect }: { family: FamilyDetail; selectedId: string; onSelect: (id: string) => void }) {
  return (
    <div className="glance">
      {family.parents.map((p) => {
        const t = todayOf(p);
        const lines = [
          p.status !== "active"
            ? { icon: BANNER[p.status].icon, text: STATUS[p.status].text(p.call_name) }
            : t.check
              ? { icon: "✅", text: "Replied to today's good morning" }
              : { icon: "⏳", text: "No reply yet today" },
          { icon: "💊", text: t.totalDoses ? `${t.taken} of ${t.totalDoses} medicines taken` : "No medicines added" },
          ...(t.check ? [{ icon: "🙂", text: [t.check.mood, t.check.sleep].filter(Boolean).join(" · ") || "Replied" }] : []),
          ...(t.check?.pain ? [{ icon: "🩺", text: `Pain: ${t.check.pain}` }] : []),
          ...(t.alerts.length ? [{ icon: "🚨", text: `${t.alerts.length} alert${t.alerts.length > 1 ? "s" : ""} today`, alert: true }] : []),
        ];
        return (
          <button key={p.id} className={`card glance-card ${p.id === selectedId ? "on" : ""}`} onClick={() => onSelect(p.id)}>
            <div className="glance-head">
              <span className="glance-avatar">{p.call_name.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>{p.call_name}</strong>
                <span>{p.name}</span>
              </div>
              <span className={`pill ${STATUS[p.status].cls}`}>{p.status === "active" ? "Active" : p.status === "stopped" ? "Paused" : "Waiting"}</span>
            </div>
            <ul>
              {lines.map((l, i) => (
                <li key={i} className={"alert" in l && l.alert ? "glance-alert" : ""}>
                  <span>{l.icon}</span> {l.text}
                </li>
              ))}
            </ul>
          </button>
        );
      })}
    </div>
  );
}

export function Overview({ family, parent, onOpen }: { family: FamilyDetail; parent: ParentDetail; onOpen: (tab: FamilyTab) => void }) {
  const today = parentToday(parent.timezone);
  const { check, meds, upcoming, totalDoses, taken, alerts: todayAlerts } = todayOf(parent);
  const status = STATUS[parent.status];
  const lastReply = parent.last_inbound_at
    ? new Date(parent.last_inbound_at).toLocaleString("en-US", { timeZone: family.timezone, weekday: "short", hour: "numeric", minute: "2-digit" })
    : null;
  const sameZone = parent.timezone === family.timezone;
  const morningYou = convertTime(parent.checkin_time, parent.timezone, family.timezone);
  const week = [...parent.recent_checks].sort((x, y) => y.check_date.localeCompare(x.check_date)).slice(0, 7);
  const accepted = family.contacts.filter((c) => c.consent_status === "accepted").length;
  const pending = family.contacts.length - accepted;

  return (
    <div className="ov">
      <section className={`ov-banner ${BANNER[parent.status].cls}`}>
        <span className="ov-avatar">{parent.call_name.slice(0, 1).toUpperCase()}</span>
        <div className="ov-banner-text">
          <strong>{BANNER[parent.status].icon} {status.text(parent.call_name)}</strong>
          <span>{lastReply ? `Last message from ${parent.call_name}: ${lastReply} (your time)` : `No reply from ${parent.call_name} yet`}</span>
        </div>
        <div className="ov-banner-side">
          <span>Good morning</span>
          <strong>{formatHHMM(parent.checkin_time)}</strong>
          {!sameZone && morningYou && <small>{morningYou} your time</small>}
        </div>
      </section>

      {todayAlerts.map((a, i) => (
        <div key={i} className="notice error ov-alert">
          🚨 <span><b>{a.level}</b>: {a.reason}{a.acknowledged_by ? ` · handled by ${a.acknowledged_by}` : ""}</span>
        </div>
      ))}

      <div className="ov-stats">
        {[
          { icon: "🙂", label: "Mood", value: check?.mood ?? "–" },
          { icon: "😴", label: "Sleep", value: check?.sleep ?? "–" },
          { icon: "🩺", label: "Pain", value: check?.pain ?? (check ? "None mentioned" : "–") },
          { icon: "💊", label: "Medicines today", value: totalDoses ? `${taken} of ${totalDoses} taken` : "None added" },
        ].map((t) => (
          <div key={t.label} className="card ov-stat">
            <span className="ov-stat-ic">{t.icon}</span>
            <span className="ov-stat-label">{t.label}</span>
            <strong>{t.value}</strong>
          </div>
        ))}
      </div>
      {!check && <p className="sub-text ov-hint">Mood, sleep and pain appear here once {parent.call_name} replies to today&apos;s good-morning message.</p>}

      <div className="ov-grid">
        <section className="card ov-card">
          <div className="ov-card-head">
            <h3>Medicines today</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => onOpen("medicines")}>Edit</button>
          </div>
          {totalDoses === 0 && <p className="sub-text">No medicines added yet.</p>}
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
                <span className="dose-meds">{meds.filter((m) => m.times.includes(t)).map((m) => (m.food ? `${m.name} (${FOOD_TEXT[m.food]})` : m.name)).join(", ")}</span>
                <span className="pill">🕒 Later today</span>
              </li>
            ))}
          </ul>
          {!sameZone && totalDoses > 0 && <p className="sub-text">Times are {parent.call_name}&apos;s time.</p>}
        </section>

        <section className="card ov-card">
          <div className="ov-card-head">
            <h3>Last 7 days</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => onOpen("messages")}>Messages</button>
          </div>
          {week.length === 0 ? (
            <p className="sub-text">The daily check-ins will show up here.</p>
          ) : (
            <ul className="ov-week">
              {week.map((c) => (
                <li key={c.check_date}>
                  <span className="ov-week-day">{c.check_date === today ? "Today" : shortDay(c.check_date)}</span>
                  <span className={`ov-dot ${c.replied ? "on" : ""}`} title={c.replied ? "Replied" : "No reply"} />
                  <span className="ov-week-text">
                    {c.replied ? [c.mood, c.sleep].filter(Boolean).join(" · ") || "Replied" : "No reply"}
                    {c.medicines_missed.length > 0 && <em> · missed {c.medicines_missed.join(", ")}</em>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="ov-links">
        <button className="card ov-link" onClick={() => onOpen("contacts")}>
          <Users size={18} />
          <span>
            <strong>{family.contacts.length} emergency contact{family.contacts.length === 1 ? "" : "s"}</strong>
            <small>{accepted} accepted{pending ? ` · ${pending} invite pending` : ""}</small>
          </span>
        </button>
        <button className="card ov-link" onClick={() => onOpen("settings")}>
          <MessageSquare size={18} />
          <span>
            <strong>Your daily update at {formatHHMM(family.summary_time)}</strong>
            <small>Your time · change in Settings</small>
          </span>
        </button>
        <button className="card ov-link" onClick={() => onOpen("morning")}>
          <AlarmClock size={18} />
          <span>
            <strong>Good morning at {formatHHMM(parent.checkin_time)}</strong>
            <small>{parent.call_name}&apos;s time · change time</small>
          </span>
        </button>
      </div>
    </div>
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
    <Card narrow>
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
  p.medicines.map(medicineFromOut);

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
      const course = m.name.trim() && courseError(m);
      if (course) found[`medicines.${i}.course`] = course;
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    run(() =>
      saveMyMedicines(parent.id, meds.map(medicineToInput)),
    );
  };

  return (
    <Card>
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
    <Card narrow>
      <form className="family-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {rows.map((r, i) => (
          <div key={r.key} className="row-card">
            <div className="contact-head">
              <span className="contact-num">{i + 1}</span>
              <strong>Contact {i + 1}</strong>
              {r.consent_status && CONSENT[r.consent_status] && <span className={`pill ${CONSENT[r.consent_status].cls}`}>{CONSENT[r.consent_status].text}</span>}
              {rows.length > 1 && (
                <button type="button" className="icon-btn contact-remove" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label="Remove contact" title="Remove contact">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <div className="grid-2">
              <Field label="Name" error={errors[`${i}.name`]}>
                <Input value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} invalid={!!errors[`${i}.name`]} />
              </Field>
              <Field label="WhatsApp / phone" error={errors[`${i}.phone`]}>
                <PhoneInput value={r.phone} onChange={(v) => patch(r.key, { phone: v, consent_status: undefined })} invalid={!!errors[`${i}.phone`]} />
              </Field>
            </div>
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

/** Everything about one parent except the WhatsApp number, plus "Remove this parent". */
export function ParentDetailsCard({
  parent, onSaved, onError, onRemoved,
}: Omit<CardProps, "family"> & { parent: ParentDetail; onRemoved: (f: FamilyDetail, name: string) => void }) {
  const fromParent = () => ({
    name: parent.name, call_name: parent.call_name, language: parent.language, lives_with: parent.lives_with as LivesWith,
    address: parent.address, conditions: parent.conditions as Condition[], other_conditions: parent.other_conditions ?? "",
    hospital_name: parent.hospital_name ?? "", hospital_phone: parent.hospital_phone ?? "",
  });
  const [d, setD] = useState(fromParent);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  useEffect(() => {
    setD(fromParent());
    setConfirming(false);
  }, [parent.id, JSON.stringify(parent)]); // eslint-disable-line react-hooks/exhaustive-deps
  const { run, button } = useSave(onSaved, onError);
  const set = <K extends keyof ReturnType<typeof fromParent>>(k: K, v: ReturnType<typeof fromParent>[K]) => setD({ ...d, [k]: v });
  const toggle = (c: Condition) => set("conditions", d.conditions.includes(c) ? d.conditions.filter((x) => x !== c) : [...d.conditions, c]);

  const save = () => {
    const e: Record<string, string> = {};
    if (d.name.trim().length < 2) e.name = "Parent's name is required";
    if (!d.call_name.trim()) e.call_name = "What should we call them?";
    if (!d.language) e.language = "Pick a language";
    if (d.address.trim().length < 5) e.address = "Address is required";
    const hp = d.hospital_phone.replace(/[\s\-()]/g, "");
    if (hp && !/^\+[1-9]\d{7,14}$/.test(hp)) e.hospital_phone = "Include country code, e.g. +91…";
    setErrors(e);
    if (Object.keys(e).length) return;
    run(() =>
      updateMyParent(parent.id, {
        name: d.name.trim(), call_name: d.call_name.trim(), language: d.language, lives_with: d.lives_with, address: d.address.trim(),
        conditions: d.conditions, other_conditions: d.conditions.includes("other") ? d.other_conditions.trim() || null : null,
        hospital_name: d.hospital_name.trim() || null, hospital_phone: hp,
      }),
    );
  };

  const remove = async () => {
    setRemoving(true);
    try {
      onRemoved(await removeMyParent(parent.id), parent.call_name);
    } catch (err) {
      onError(err);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Card narrow>
      <form className="family-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="grid-2">
          <Field label="Full name" error={errors.name}>
            <Input value={d.name} onChange={(e) => set("name", e.target.value)} invalid={!!errors.name} />
          </Field>
          <Field label="What we call them" error={errors.call_name} hint="e.g. Amma, Appa, Papa ji">
            <Input value={d.call_name} onChange={(e) => set("call_name", e.target.value)} invalid={!!errors.call_name} />
          </Field>
        </div>
        <Field label="WhatsApp" hint="To change this number, message the ParentVox team (the new number has to say Yes first).">
          <Input value={parent.whatsapp} disabled />
        </Field>
        <Field label="Language" error={errors.language} hint="All messages and voice notes are in this language.">
          <div className="lang-pick" role="radiogroup" aria-label="Language">
            {LANGUAGES.map((l) => (
              <button type="button" key={l} role="radio" aria-checked={d.language === l} className={`lang-opt ${d.language === l ? "on" : ""}`} onClick={() => set("language", l)}>
                <strong>{LANGUAGE_NATIVE[l] ?? l}</strong>
                {LANGUAGE_NATIVE[l] && LANGUAGE_NATIVE[l] !== l && <span>{l}</span>}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Who do they live with?">
          <div className="choice-grid">
            {LIVES_WITH.map((o) => (
              <button type="button" key={o.value} className={`choice ${d.lives_with === o.value ? "on" : ""}`} onClick={() => set("lives_with", o.value)}>
                <strong>{o.label}</strong>
                <span>{o.hint}</span>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Full address" error={errors.address} hint="Shared with emergency contacts only in an emergency.">
          <Textarea value={d.address} onChange={(e) => set("address", e.target.value)} invalid={!!errors.address} />
        </Field>
        <Field label="Health conditions">
          <div className="chips">
            {CONDITIONS.map((c) => (
              <button type="button" key={c.value} className={`chip ${d.conditions.includes(c.value) ? "on" : ""}`} onClick={() => toggle(c.value)}>
                {c.label}
              </button>
            ))}
          </div>
        </Field>
        {d.conditions.includes("other") && (
          <Field label="Other conditions">
            <Input value={d.other_conditions} onChange={(e) => set("other_conditions", e.target.value)} placeholder="e.g. kidney stones" />
          </Field>
        )}
        <div className="grid-2">
          <Field label="Nearest hospital (optional)">
            <Input value={d.hospital_name} onChange={(e) => set("hospital_name", e.target.value)} />
          </Field>
          <Field label="Hospital phone (optional)" error={errors.hospital_phone}>
            <Input value={d.hospital_phone} onChange={(e) => set("hospital_phone", e.target.value)} inputMode="tel" placeholder="+91 522 123 4567" invalid={!!errors.hospital_phone} />
          </Field>
        </div>
        {button(`Save ${parent.call_name}'s details`)}
      </form>

      <section className="danger-zone">
        <h3 className="mini-head">Remove {parent.call_name}</h3>
        {!confirming ? (
          <>
            <p className="sub-text">
              ParentVox stops messaging {parent.call_name}, and {parent.call_name}&apos;s medicines, check-ins and messages are deleted.
            </p>
            <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
              <Trash2 size={16} /> Remove {parent.call_name}
            </button>
          </>
        ) : (
          <div className="notice error danger-confirm" role="alert">
            <span>
              <strong>Remove {parent.call_name} for good?</strong> This can&apos;t be undone. You can add {parent.call_name} again later, but the history will be gone.
            </span>
            <div className="danger-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)} disabled={removing}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={remove} disabled={removing}>
                {removing ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />} Yes, remove {parent.call_name}
              </button>
            </div>
          </div>
        )}
      </section>
    </Card>
  );
}

export function MySettingsCard({ family, onSaved, onError }: CardProps) {
  const [me, setMe] = useState({ child_name: family.child_name, relation: family.relation, city: family.city ?? "" });
  const [meErr, setMeErr] = useState<string | null>(null);
  const details = useSave(onSaved, onError);
  const [summary, setSummary] = useState(family.summary_time);
  const [country, setCountry] = useState<string>(countryForZone(family.timezone) ?? "IN");
  const [tz, setTz] = useState(family.timezone);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { run, button } = useSave(onSaved, onError);

  const saveMe = () => {
    if (me.child_name.trim().length < 2) return setMeErr("Please enter your name");
    if (me.relation.trim().length < 2) return setMeErr("Please pick your relation");
    setMeErr(null);
    details.run(() => updateMyFamily({ child_name: me.child_name.trim(), relation: me.relation.trim(), city: me.city.trim() }));
  };

  return (
    <Card narrow>
      <form className="family-form" onSubmit={(e) => { e.preventDefault(); saveMe(); }}>
        <h3 className="mini-head">Your details</h3>
        <Field label="Your name">
          <Input value={me.child_name} onChange={(e) => setMe({ ...me, child_name: e.target.value })} />
        </Field>
        <Field label="Your relation to the parent">
          <div className="chips">
            {RELATIONS.map((r) => (
              <button type="button" key={r} className={`chip ${me.relation === r ? "on" : ""}`} onClick={() => setMe({ ...me, relation: r })}>
                {r}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Your city (optional)">
          <Input value={me.city} onChange={(e) => setMe({ ...me, city: e.target.value })} />
        </Field>
        <Field label="Your WhatsApp" hint="To change your number, message the ParentVox team (the new number has to agree to updates first).">
          <Input value={family.whatsapp} disabled />
        </Field>
        {meErr && <div className="notice error">{meErr}</div>}
        {details.button("Save my details")}
      </form>

      <form className="family-form pw-form" onSubmit={(e) => { e.preventDefault(); run(() => updateMyFamily({ summary_time: summary, timezone: tz })); }}>
        <h3 className="mini-head">Daily summary</h3>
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

/** Conversation history with a calendar: pick a day (or All) to see that day's messages, like the team dashboard. */
export function MessagesCard({ parent, onError }: { parent: ParentDetail; onError: (e: unknown) => void }) {
  const [messages, setMessages] = useState<MessageOut[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [days, setDays] = useState<ConversationDay[]>([]);
  const [day, setDay] = useState(""); // "" = all days
  const [busy, setBusy] = useState(false);
  const today = parentToday(parent.timezone);

  const load = () => {
    setBusy(true);
    Promise.all([fetchMyParentConversation(parent.id, { day: day || undefined }), fetchMyParentDays(parent.id)])
      .then(([c, d]) => {
        setMessages(c.messages);
        setHasMore(c.has_more);
        setDays(d);
      })
      .catch(onError)
      .finally(() => setBusy(false));
  };
  useEffect(load, [parent.id, day]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadOlder = () => {
    if (!messages?.length) return;
    setBusy(true);
    fetchMyParentConversation(parent.id, { day: day || undefined, before: messages[0].created_at })
      .then((c) => {
        setMessages([...c.messages, ...messages]);
        setHasMore(c.has_more);
      })
      .catch(onError)
      .finally(() => setBusy(false));
  };

  const count = day ? days.find((d) => d.day.slice(0, 10) === day)?.count : undefined;
  const label = !day ? "All messages" : `${dayLabel(day)}${count ? ` · ${count} message${count === 1 ? "" : "s"}` : ""}`;

  return (
    <div className="convo-layout">
      <aside className="card convo-cal">
        <ConvoCalendar days={days} selected={day} onSelect={setDay} today={today} />
      </aside>
      <section className="card convo-main">
        <div className="convo-main-head">
          <strong>{label}</strong>
          <button type="button" className="btn btn-soft btn-sm" onClick={load} disabled={busy}>
            <RefreshCw size={14} className={busy ? "spin" : ""} /> Refresh
          </button>
        </div>
        <div className="family-convo">
          {hasMore && (
            <button type="button" className="add-btn convo-older" onClick={loadOlder} disabled={busy}>
              Load older messages
            </button>
          )}
          {messages === null ? (
            <Loader2 className="spin" />
          ) : messages.length === 0 ? (
            <p className="sub-text">{day ? "No messages on this day." : "No messages yet."}</p>
          ) : (
            <ConversationView messages={messages} />
          )}
        </div>
      </section>
    </div>
  );
}

