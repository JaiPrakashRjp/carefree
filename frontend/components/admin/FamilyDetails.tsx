"use client";

import { AlertTriangle, Brain, HeartPulse, Pencil, Phone, Pill, Plus, Save, Trash2, User, UserRound, Users, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import {
  type FamilyDetail,
  fetchFamilyDetails,
  type ParentDetail,
  replaceContacts,
  replaceMedicines,
  updateFamily,
  updateParent,
} from "@/lib/adminApi";
import { MedicineEditor } from "@/components/family/MedicineEditor";
import { CountrySelect, TimeZoneSelect } from "@/components/ui/PhoneInput";
import { FOOD_TEXT, medicineFromOut, medicineToInput, shortDate, todayIso } from "@/lib/medicines";
import { CONDITIONS, LANGUAGES, LIVES_WITH, RELATIONS } from "@/lib/constants";
import { countryForZone, formatHHMM, zoneLabel } from "@/lib/countries";
import { uid } from "@/lib/id";
import type { Condition, MedicineForm } from "@/lib/types";
import { EVENING_PRESETS, MORNING_PRESETS, TimePicker } from "@/components/ui/TimePicker";

const STATUS_TEXT = { active: "Active", awaiting_consent: "Awaiting consent", stopped: "Stopped" } as const;
const STATUS_PILL = { active: "pill-green", awaiting_consent: "pill-orange", stopped: "pill-sage" } as const;
const condLabel = (c: string) => CONDITIONS.find((x) => x.value === c)?.label ?? c;
const livesLabel = (v: string) => LIVES_WITH.find((x) => x.value === v)?.label ?? v;
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

function Section({ title, icon, editing, onEdit, onCancel, onSave, saving, children }: {
  title: string; icon: ReactNode; editing?: boolean; onEdit?: () => void; onCancel?: () => void; onSave?: () => void;
  saving?: boolean; children: ReactNode;
}) {
  return (
    <div className="card detail-card">
      <div className="detail-head">
        <h3>{icon} {title}</h3>
        {onEdit && !editing && (
          <button className="btn btn-soft btn-sm" onClick={onEdit}><Pencil size={14} /> Edit</button>
        )}
        {editing && (
          <div className="nav-actions">
            <button className="btn btn-ghost btn-sm" onClick={onCancel} disabled={saving}><X size={14} /> Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={onSave} disabled={saving}><Save size={14} /> {saving ? "Saving…" : "Save"}</button>
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

const Row = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="kv"><span>{label}</span><strong>{value || "—"}</strong></div>
);

/** Everything stored about one family, with inline editing. */
export function FamilyDetails({ familyId, focusParentId, onAuthError }: {
  familyId: string; focusParentId?: string; onAuthError: (e: unknown) => void;
}) {
  const [data, setData] = useState<FamilyDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null); // which section is open
  const [draft, setDraft] = useState<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await fetchFamilyDetails(familyId));
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "Could not load details");
    }
  }, [familyId, onAuthError]);

  useEffect(() => {
    setEditing(null);
    load();
  }, [load]);

  const save = async (fn: () => Promise<FamilyDetail>) => {
    setSaving(true);
    setError(null);
    try {
      setData(await fn());
      setEditing(null);
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const start = (key: string, value: unknown) => {
    setDraft(structuredClone(value));
    setEditing(key);
  };

  if (!data) return error ? <div className="notice error">{error}</div> : <p className="empty">Loading…</p>;

  const parents = focusParentId ? data.parents.filter((p) => p.id === focusParentId) : data.parents;
  const set = (k: string, v: unknown) => setDraft((d: Record<string, unknown>) => ({ ...d, [k]: v }));

  return (
    <div className="details">
      {error && <div className="notice error">{error}</div>}

      {/* ── Child / account owner ── */}
      <Section
        title="Family (account owner)" icon={<User size={18} />}
        editing={editing === "family"} saving={saving}
        onEdit={() => start("family", {
          child_name: data.child_name, relation: data.relation, whatsapp: data.whatsapp, country: data.country, city: data.city ?? "",
          timezone: data.timezone, summary_time: data.summary_time, _country: countryForZone(data.timezone) ?? "IN",
        })}
        onCancel={() => setEditing(null)}
        onSave={() => {
          const { _country, ...rest } = draft; void _country;
          return save(() => updateFamily(data.id, { ...rest, city: rest.city || null }));
        }}
      >
        {editing === "family" ? (
          <div className="grid-2">
            <Field label="Name"><Input value={draft.child_name} onChange={(e) => set("child_name", e.target.value)} /></Field>
            <Field label="Relation"><Select value={draft.relation} onChange={(e) => set("relation", e.target.value)} options={RELATIONS} /></Field>
            <Field label="WhatsApp" hint="With country code"><Input value={draft.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></Field>
            <Field label="Country"><Input value={draft.country} onChange={(e) => set("country", e.target.value)} /></Field>
            <Field label="City"><Input value={draft.city} onChange={(e) => set("city", e.target.value)} /></Field>
            <Field label="Time zone country"><CountrySelect value={draft._country} onChange={(c) => set("_country", c)} /></Field>
            <Field label="Time zone"><TimeZoneSelect country={draft._country} value={draft.timezone} onChange={(tz) => set("timezone", tz)} /></Field>
            <Field label="Daily summary time (their time)"><TimePicker value={draft.summary_time} onChange={(v) => set("summary_time", v)} presets={EVENING_PRESETS} /></Field>
          </div>
        ) : (
          <div className="kv-grid">
            <Row label="Name" value={data.child_name} />
            <Row label="Relation" value={data.relation} />
            <Row label="WhatsApp" value={data.whatsapp} />
            <Row label="Location" value={[data.city, data.country].filter(Boolean).join(", ")} />
            <Row label="Time zone" value={zoneLabel(data.timezone)} />
            <Row label="Daily summary" value={`${formatHHMM(data.summary_time)} (their time)`} />
            <Row label="Dashboard login" value={data.email ?? "Not set"} />
            <Row label="Signed up" value={fmt(data.created_at)} />
          </div>
        )}
      </Section>

      {parents.map((p) => (
        <ParentSections key={p.id} p={p} editing={editing} draft={draft} saving={saving}
          start={start} setEditing={setEditing} set={set} setDraft={setDraft} save={save} />
      ))}

      {/* ── Emergency contacts ── */}
      <Section
        title="Emergency contacts (alert order)" icon={<Users size={18} />}
        editing={editing === "contacts"} saving={saving}
        onEdit={() => start("contacts", data.contacts.map(({ name, phone, relation, near_parent }) => ({ name, phone, relation: relation ?? "", near_parent })))}
        onCancel={() => setEditing(null)}
        onSave={() => save(() => replaceContacts(data.id, draft.map((c: { relation: string }) => ({ ...c, relation: c.relation || null }))))}
      >
        {editing === "contacts" ? (
          <div className="list">
            {draft.map((c: { name: string; phone: string; relation: string; near_parent: boolean }, i: number) => (
              <div className="row-card" key={i}>
                <div className="grid-2">
                  <Field label={`#${i + 1} Name`}><Input value={c.name} onChange={(e) => setDraft(draft.map((x: object, j: number) => (j === i ? { ...x, name: e.target.value } : x)))} /></Field>
                  <Field label="Phone"><Input value={c.phone} onChange={(e) => setDraft(draft.map((x: object, j: number) => (j === i ? { ...x, phone: e.target.value } : x)))} /></Field>
                  <Field label="Relation"><Input value={c.relation} onChange={(e) => setDraft(draft.map((x: object, j: number) => (j === i ? { ...x, relation: e.target.value } : x)))} /></Field>
                  <div className="row-top" style={{ alignItems: "center" }}>
                    <label className="toggle"><input type="checkbox" checked={c.near_parent} onChange={(e) => setDraft(draft.map((x: object, j: number) => (j === i ? { ...x, near_parent: e.target.checked } : x)))} /> Lives near parent</label>
                    {draft.length > 1 && (
                      <button className="icon-btn" style={{ marginTop: 0 }} onClick={() => setDraft(draft.filter((_: unknown, j: number) => j !== i))} aria-label="Remove contact"><Trash2 size={16} /></button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {draft.length < 5 && (
              <button className="add-btn" onClick={() => setDraft([...draft, { name: "", phone: "", relation: "", near_parent: false }])}><Plus size={16} /> Add contact</button>
            )}
          </div>
        ) : (
          <table className="table">
            <thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Relation</th><th>Nearby</th><th>Invite</th></tr></thead>
            <tbody>
              {data.contacts.map((c) => (
                <tr key={c.id}>
                  <td>{c.priority}</td><td><strong>{c.name}</strong></td><td>{c.phone}</td><td>{c.relation || "—"}</td>
                  <td>{c.near_parent ? "Yes" : "No"}</td>
                  <td><span className={`pill ${c.consent_status === "accepted" ? "pill-green" : "pill-orange"}`}>{c.consent_status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </div>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function ParentSections({ p, editing, draft, saving, start, setEditing, set, setDraft, save }: {
  p: ParentDetail; editing: string | null; draft: any; saving: boolean;
  start: (k: string, v: unknown) => void; setEditing: (k: string | null) => void; set: (k: string, v: unknown) => void;
  setDraft: (v: any) => void; save: (fn: () => Promise<FamilyDetail>) => Promise<void>;
}) {
  const kParent = `parent-${p.id}`;
  const kMeds = `meds-${p.id}`;
  return (
    <>
      <Section
        title={`Parent: ${p.call_name}`} icon={<UserRound size={18} />}
        editing={editing === kParent} saving={saving}
        onEdit={() => start(kParent, {
          name: p.name, call_name: p.call_name, whatsapp: p.whatsapp, language: p.language, lives_with: p.lives_with,
          address: p.address, conditions: p.conditions, other_conditions: p.other_conditions ?? "",
          hospital_name: p.hospital_name ?? "", hospital_phone: p.hospital_phone ?? "", checkin_time: p.checkin_time,
          timezone: p.timezone, _country: countryForZone(p.timezone) ?? "IN",
        })}
        onCancel={() => setEditing(null)}
        onSave={() => {
          const { _country, ...rest } = draft; void _country;
          return save(() => updateParent(p.id, { ...rest, other_conditions: rest.other_conditions || null, hospital_name: rest.hospital_name || null }));
        }}
      >
        {editing === kParent ? (
          <div className="grid-2">
            <Field label="Full name"><Input value={draft.name} onChange={(e) => set("name", e.target.value)} /></Field>
            <Field label="Called"><Input value={draft.call_name} onChange={(e) => set("call_name", e.target.value)} /></Field>
            <Field label="WhatsApp" hint="With country code"><Input value={draft.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></Field>
            <Field label="Language"><Select value={draft.language} onChange={(e) => set("language", e.target.value)} options={LANGUAGES.includes(draft.language) ? LANGUAGES : [draft.language, ...LANGUAGES]} /></Field>
            <Field label="Lives with"><Select value={livesLabel(draft.lives_with)} onChange={(e) => set("lives_with", LIVES_WITH.find((x) => x.label === e.target.value)?.value)} options={LIVES_WITH.map((x) => x.label)} /></Field>
            <Field label="Good morning time (their time)"><TimePicker value={draft.checkin_time} onChange={(v) => set("checkin_time", v)} presets={MORNING_PRESETS} /></Field>
            <Field label="Lives in"><CountrySelect value={draft._country} onChange={(c) => set("_country", c)} /></Field>
            <Field label="Time zone"><TimeZoneSelect country={draft._country} value={draft.timezone} onChange={(tz) => set("timezone", tz)} /></Field>
            <Field label="Address" className="span-2"><Textarea value={draft.address} onChange={(e) => set("address", e.target.value)} /></Field>
            <Field label="Health conditions" className="span-2">
              <div className="chips">
                {CONDITIONS.map((c) => {
                  const on = draft.conditions.includes(c.value);
                  return (
                    <button type="button" key={c.value} className={`chip ${on ? "on" : ""}`}
                      onClick={() => set("conditions", on ? draft.conditions.filter((x: Condition) => x !== c.value) : [...draft.conditions, c.value])}>
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label="Other conditions"><Input value={draft.other_conditions} onChange={(e) => set("other_conditions", e.target.value)} /></Field>
            <Field label="Nearest hospital"><Input value={draft.hospital_name} onChange={(e) => set("hospital_name", e.target.value)} /></Field>
            <Field label="Hospital phone"><Input value={draft.hospital_phone} onChange={(e) => set("hospital_phone", e.target.value)} /></Field>
          </div>
        ) : (
          <div className="kv-grid">
            <Row label="Full name" value={p.name} />
            <Row label="Called" value={p.call_name} />
            <Row label="WhatsApp" value={p.whatsapp} />
            <Row label="Status" value={<span className={`pill ${STATUS_PILL[p.status]}`}>{STATUS_TEXT[p.status]}</span>} />
            <Row label="Language" value={p.language} />
            <Row label="Lives" value={livesLabel(p.lives_with)} />
            <Row label="Good morning" value={`${formatHHMM(p.checkin_time)} (their time)`} />
            <Row label="Time zone" value={zoneLabel(p.timezone)} />
            <Row label="Consent given" value={fmt(p.consent_at)} />
            <Row label="Conditions" value={[...p.conditions.map(condLabel), p.other_conditions].filter(Boolean).join(", ")} />
            <Row label="Nearest hospital" value={[p.hospital_name, p.hospital_phone].filter(Boolean).join(" · ")} />
            <Row label="Last message" value={fmt(p.last_inbound_at)} />
            <Row label="Address" value={p.address} />
          </div>
        )}
      </Section>

      <Section
        title={`Medicines: ${p.call_name}`} icon={<Pill size={18} />}
        editing={editing === kMeds} saving={saving}
        onEdit={() => start(kMeds, p.medicines.map(medicineFromOut))}
        onCancel={() => setEditing(null)}
        onSave={() => save(() => replaceMedicines(p.id, (draft as MedicineForm[])
          .filter((m) => m.name.trim() && m.times.some(Boolean))
          .map(medicineToInput)))}
      >
        {editing === kMeds ? (
          <MedicineEditor medicines={draft} onChange={setDraft} parentTz={p.timezone} childTz={p.timezone} parentName={p.call_name} />
        ) : p.medicines.length === 0 ? (
          <p className="sub-text">No medicines added.</p>
        ) : (
          <>
            <table className="table">
              <thead><tr><th>Medicine</th><th>Type</th><th>Dose</th><th>Times (their time)</th><th>Food</th><th>Course</th><th>Critical</th></tr></thead>
              <tbody>
                {p.medicines.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong></td><td>{m.kind}</td><td>{m.dose || "—"}</td>
                    <td>{m.times.map(formatHHMM).join(", ")}</td>
                    <td>{m.food ? FOOD_TEXT[m.food] : "—"}</td>
                    <td>
                      {m.start_date || m.end_date ? (
                        <>
                          {m.start_date ? shortDate(m.start_date) : "…"} → {m.end_date ? shortDate(m.end_date) : "…"}
                          {m.end_date && m.end_date < todayIso() && <> <span className="pill pill-sage">Finished</span></>}
                        </>
                      ) : "Every day"}
                    </td>
                    <td>{m.critical ? <span className="pill pill-orange">Critical</span> : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {p.today_doses.length > 0 && (
              <table className="table">
                <thead><tr><th>Today</th><th>Medicines</th><th>Status</th></tr></thead>
                <tbody>
                  {p.today_doses.map((d) => (
                    <tr key={d.dose_time}>
                      <td>{formatHHMM(d.dose_time)}</td><td>{d.medicines.join(", ")}</td>
                      <td>
                        <span className={`pill ${d.status === "taken" ? "pill-green" : d.status === "missed" ? "pill-red" : "pill-orange"}`}>
                          {d.status === "sent" ? "no answer" : d.status.replace("_", " ")}{d.followup_sent_at ? " · reminded" : ""}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </Section>

      <Section title={`Daily health checks: ${p.call_name}`} icon={<HeartPulse size={18} />}>
        {p.recent_checks.length === 0 ? <p className="sub-text">No check-ins yet.</p> : (
          <table className="table">
            <thead><tr><th>Date</th><th>Replied</th><th>Sleep</th><th>Pain</th><th>Mood</th><th>Medicines</th><th>Notes</th></tr></thead>
            <tbody>
              {p.recent_checks.map((c) => (
                <tr key={c.check_date}>
                  <td>{new Date(c.check_date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</td>
                  <td>{c.replied ? "✅" : "❌"}</td><td>{c.sleep || "—"}</td><td>{c.pain || "—"}</td><td>{c.mood || "—"}</td>
                  <td>{[...c.medicines_taken.map((m) => `✅ ${m}`), ...c.medicines_missed.map((m) => `❌ ${m}`)].join(", ") || "—"}</td>
                  <td className="sub-text">{c.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <div className="grid-2">
        <Section title="What the AI remembers" icon={<Brain size={18} />}>
          {p.memories.length === 0 ? <p className="sub-text">Nothing yet.</p> : (
            <ul className="memory-list">{p.memories.map((m, i) => <li key={i}>{m.fact}</li>)}</ul>
          )}
        </Section>
        <Section title="Alerts" icon={<AlertTriangle size={18} />}>
          {p.alerts.length === 0 ? <p className="sub-text">No alerts.</p> : (
            <ul className="memory-list">
              {p.alerts.map((a, i) => (
                <li key={i}>
                  <span className={`pill ${a.level === "URGENT" ? "pill-orange" : "pill-sage"}`}>{a.level}</span> {a.reason}
                  <div className="sub-text">{fmt(a.created_at)} · {a.acknowledged_by ? `handled by ${a.acknowledged_by}` : "not acknowledged"}</div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
      <p className="sub-text"><Phone size={12} /> Changes to health, language or medicines also update the AI&apos;s care profile automatically.</p>
    </>
  );
}
