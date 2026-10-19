import { AnimatePresence, motion } from "framer-motion";
import { BellRing, CalendarDays, Clock, Plus, Trash2, UtensilsCrossed, X } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { TimePair } from "@/components/ui/TimePair";
import { uid } from "@/lib/id";
import { MEDICINE_KINDS } from "@/lib/constants";
import { formatHHMM } from "@/lib/countries";
import { FOOD_OPTIONS, FOOD_TEXT, shortDate, todayIso } from "@/lib/medicines";
import type { MedicineForm, MedicineKind } from "@/lib/types";
import { TimePicker } from "@/components/ui/TimePicker";

/** Common medicine times: after breakfast, lunch, evening tea, dinner. */
const MEDICINE_PRESETS = ["08:00", "13:00", "17:00", "21:00"];

export const newMedicine = (): MedicineForm => ({
  key: uid(),
  name: "",
  kind: "tablet",
  dose: "",
  times: ["08:00"],
  critical: false,
  food: null,
  start_date: null,
  end_date: null,
});

const DOSE_HINT: Record<MedicineKind, string> = {
  tablet: "1 tablet", capsule: "1 capsule", syrup: "5 ml", injection: "10 units",
  drops: "2 drops", inhaler: "2 puffs", ointment: "apply once", other: "",
};

/** The emoji at the start of each kind's label ("💊 Tablet" → "💊"), for the card's icon. */
const KIND_ICON: Record<string, string> = Object.fromEntries(
  MEDICINE_KINDS.map((k) => {
    const first = k.label.split(" ")[0];
    return [k.value, /\p{Extended_Pictographic}/u.test(first) ? first : "💊"];
  }),
);

interface MedicineEditorProps {
  medicines: MedicineForm[];
  onChange: (medicines: MedicineForm[]) => void;
  parentTz: string;
  childTz: string;
  parentName: string;
  errors?: Record<string, string>;
}

/** One line under the medicine's title: "8:00 AM, 8:00 PM · after food · until 24 Oct". */
function summary(m: MedicineForm): string {
  const parts = [m.times.filter(Boolean).map(formatHHMM).join(", ")];
  if (m.food) parts.push(FOOD_TEXT[m.food]);
  if (m.end_date) parts.push(m.end_date < todayIso() ? `finished ${shortDate(m.end_date)}` : `until ${shortDate(m.end_date)}`);
  else parts.push("every day");
  return parts.filter(Boolean).join(" · ");
}

/** Name, type, dose, times (with "= … for you"), food, course and critical. Used at sign-up and in both dashboards. */
export function MedicineEditor({ medicines, onChange, parentTz, childTz, parentName, errors = {} }: MedicineEditorProps) {
  const patch = (key: string, changes: Partial<MedicineForm>) =>
    onChange(medicines.map((m) => (m.key === key ? { ...m, ...changes } : m)));
  const remove = (key: string) => onChange(medicines.filter((m) => m.key !== key));
  const add = () => onChange([...medicines, newMedicine()]);
  const setTime = (m: MedicineForm, i: number, t: string) => patch(m.key, { times: m.times.map((x, j) => (j === i ? t : x)) });
  const addTime = (m: MedicineForm) => patch(m.key, { times: [...m.times, "20:00"] });
  const removeTime = (m: MedicineForm, i: number) => patch(m.key, { times: m.times.filter((_, j) => j !== i) });
  const who = parentName || "your parent";

  return (
    <div className="list">
      <AnimatePresence initial={false}>
        {medicines.map((m, i) => {
          const period = !!(m.start_date || m.end_date);
          const finished = !!m.end_date && m.end_date < todayIso();
          return (
            <motion.div
              key={m.key}
              layout
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -30, height: 0, marginTop: 0 }}
              transition={{ duration: 0.25 }}
              className={`med-card ${finished ? "finished" : ""}`}
            >
              <header className="med-head">
                <span className="med-icon" aria-hidden>{KIND_ICON[m.kind] ?? "💊"}</span>
                <div className="med-title">
                  <strong>{m.name.trim() || `Medicine ${i + 1}`}</strong>
                  <span>{summary(m)}</span>
                </div>
                {m.critical && <span className="pill pill-orange">Critical</span>}
                {finished && <span className="pill pill-sage">Course finished</span>}
                <button type="button" className="icon-btn med-remove" onClick={() => remove(m.key)} aria-label="Remove medicine" title="Remove medicine">
                  <Trash2 size={16} />
                </button>
              </header>

              <div className="med-basics">
                <Field label="Medicine name" className="med-name">
                  <Input value={m.name} onChange={(e) => patch(m.key, { name: e.target.value })} placeholder="e.g. Metformin 500mg" />
                </Field>
                <Field label="Type">
                  <select className="select" value={m.kind} onChange={(e) => patch(m.key, { kind: e.target.value as MedicineKind })}>
                    {MEDICINE_KINDS.map((k) => (
                      <option key={k.value} value={k.value}>{k.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Dose (optional)">
                  <Input value={m.dose} onChange={(e) => patch(m.key, { dose: e.target.value })} placeholder={DOSE_HINT[m.kind] ? `e.g. ${DOSE_HINT[m.kind]}` : "e.g. as advised"} />
                </Field>
              </div>

              <section className="med-section">
                <h4><Clock size={15} /> When to take it <small>({who}&apos;s time)</small></h4>
                <div className="med-slots">
                  {m.times.map((t, j) => (
                    <div className="med-slot" key={j}>
                      <div className="med-slot-row">
                        <TimePicker value={t} onChange={(v) => setTime(m, j, v)} presets={MEDICINE_PRESETS} compact aria-label={`Time ${j + 1}`} />
                        {m.times.length > 1 && (
                          <button type="button" className="med-slot-x" onClick={() => removeTime(m, j)} aria-label={`Remove time ${j + 1}`} title="Remove this time">
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <TimePair hhmm={t} parentTz={parentTz} childTz={childTz} compact />
                    </div>
                  ))}
                  <button type="button" className="med-slot-add" onClick={() => addTime(m)}>
                    <Plus size={15} /> Add time
                  </button>
                </div>
                {errors[`medicines.${i}.times`] && <p className="med-err">{errors[`medicines.${i}.times`]}</p>}
              </section>

              <div className="med-options">
                <section className="med-section">
                  <h4><UtensilsCrossed size={15} /> Food</h4>
                  <div className="seg-ctl" role="radiogroup" aria-label="Before or after food">
                    {FOOD_OPTIONS.map((o) => (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={m.food === o.value}
                        key={o.value ?? "any"}
                        className={m.food === o.value ? "on" : ""}
                        onClick={() => patch(m.key, { food: o.value })}
                      >
                        {o.value ? o.label.replace(/^\S+\s/, "") : "Any time"}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="med-section">
                  <h4><CalendarDays size={15} /> How long</h4>
                  <div className="seg-ctl" role="radiogroup" aria-label="How long">
                    <button type="button" role="radio" aria-checked={!period} className={!period ? "on" : ""} onClick={() => patch(m.key, { start_date: null, end_date: null })}>
                      Every day
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={period}
                      className={period ? "on" : ""}
                      onClick={() => !period && patch(m.key, { start_date: todayIso(), end_date: null })}
                    >
                      Set dates
                    </button>
                  </div>
                  {period && (
                    <div className="med-course">
                      <label>
                        <span>From</span>
                        <Input type="date" value={m.start_date ?? ""} onChange={(e) => patch(m.key, { start_date: e.target.value || null })} />
                      </label>
                      <label>
                        <span>To (last day)</span>
                        <Input type="date" value={m.end_date ?? ""} min={m.start_date ?? undefined} onChange={(e) => patch(m.key, { end_date: e.target.value || null })} />
                      </label>
                    </div>
                  )}
                  {period && (
                    <p className={errors[`medicines.${i}.course`] ? "med-err" : "med-note"}>
                      {errors[`medicines.${i}.course`] ??
                        (finished
                          ? `Finished on ${shortDate(m.end_date!)}. No more reminders.`
                          : m.end_date
                            ? `Reminders stop after ${shortDate(m.end_date)}; we'll mention it in your daily summary.`
                            : "Pick the last day, and reminders stop by themselves.")}
                    </p>
                  )}
                </section>
              </div>

              <label className={`med-critical ${m.critical ? "on" : ""}`}>
                <input type="checkbox" checked={m.critical} onChange={(e) => patch(m.key, { critical: e.target.checked })} />
                <span className="switch" aria-hidden />
                <BellRing size={16} />
                <span>
                  <strong>Critical medicine</strong>
                  <small>Important medicine (e.g. BP, sugar, heart): marked as critical in your alert</small>
                </span>
              </label>
            </motion.div>
          );
        })}
      </AnimatePresence>

      <button type="button" className="add-btn" onClick={add}>
        <Plus size={18} /> Add another medicine
      </button>
      {medicines.length === 0 && <p className="hint">No regular medicines? You can leave this empty.</p>}
    </div>
  );
}
