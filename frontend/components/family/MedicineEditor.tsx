import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2, X } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { TimePair } from "@/components/ui/TimePair";
import { uid } from "@/lib/id";
import { MEDICINE_KINDS } from "@/lib/constants";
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
});

const DOSE_HINT: Record<MedicineKind, string> = {
  tablet: "1 tablet", capsule: "1 capsule", syrup: "5 ml", injection: "10 units",
  drops: "2 drops", inhaler: "2 puffs", ointment: "apply once", other: "",
};

interface MedicineEditorProps {
  medicines: MedicineForm[];
  onChange: (medicines: MedicineForm[]) => void;
  parentTz: string;
  childTz: string;
  parentName: string;
  errors?: Record<string, string>;
}

/** Name, type, dose, exact times (with "= … for you"), critical. Used at sign-up and in the family dashboard. */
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
        {medicines.map((m, i) => (
          <motion.div
            key={m.key}
            layout
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -30, height: 0, marginTop: 0 }}
            transition={{ duration: 0.25 }}
            className="row-card"
          >
            <div className="med-top">
              <Field label={`Medicine ${i + 1}`}>
                <Input value={m.name} onChange={(e) => patch(m.key, { name: e.target.value })} placeholder="e.g. Metformin 500mg" />
              </Field>
              <Field label="Dose (optional)" className="med-dose">
                <Input value={m.dose} onChange={(e) => patch(m.key, { dose: e.target.value })} placeholder={DOSE_HINT[m.kind] ? `e.g. ${DOSE_HINT[m.kind]}` : "e.g. as advised"} />
              </Field>
              <button type="button" className="icon-btn med-remove" onClick={() => remove(m.key)} aria-label="Remove medicine" title="Remove medicine">
                <Trash2 size={16} />
              </button>
            </div>

            <Field label="Type">
              <div className="chips">
                {MEDICINE_KINDS.map((k) => (
                  <button
                    type="button"
                    key={k.value}
                    className={`chip ${m.kind === k.value ? "on" : ""}`}
                    onClick={() => patch(m.key, { kind: k.value })}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={`Time(s) to take it (${who}'s time)`} error={errors[`medicines.${i}.times`]}>
              <div className="med-times">
                {m.times.map((t, j) => (
                  <div className="med-time" key={j}>
                    <TimePicker
                      value={t}
                      onChange={(v) => setTime(m, j, v)}
                      presets={MEDICINE_PRESETS}
                      compact
                      aria-label={`Time ${j + 1}`}
                    />
                    {m.times.length > 1 ? (
                      <button type="button" className="icon-btn med-time-x" onClick={() => removeTime(m, j)} aria-label={`Remove time ${j + 1}`} title="Remove this time">
                        <X size={15} />
                      </button>
                    ) : (
                      <span aria-hidden />
                    )}
                    <TimePair hhmm={t} parentTz={parentTz} childTz={childTz} compact />
                  </div>
                ))}
                <button type="button" className="chip add-time" onClick={() => addTime(m)}>
                  <Plus size={14} /> Add another time
                </button>
              </div>
            </Field>

            <label className="toggle">
              <input type="checkbox" checked={m.critical} onChange={(e) => patch(m.key, { critical: e.target.checked })} />
              Critical: alert me if missed
            </label>
          </motion.div>
        ))}
      </AnimatePresence>

      <button type="button" className="add-btn" onClick={add}>
        <Plus size={18} /> Add another medicine
      </button>
      {medicines.length === 0 && <p className="hint">No regular medicines? You can leave this empty.</p>}
    </div>
  );
}
