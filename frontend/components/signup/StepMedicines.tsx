import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { uid } from "@/lib/id";
import { MED_TIMES } from "@/lib/constants";
import type { MedicineForm, MedTime } from "@/lib/types";
import type { StepProps } from "./stepProps";

export const newMedicine = (): MedicineForm => ({
  key: uid(),
  name: "",
  times: ["morning"],
  critical: false,
});

export function StepMedicines({ form, update, errors }: StepProps) {
  const patch = (key: string, changes: Partial<MedicineForm>) =>
    update((f) => ({ ...f, medicines: f.medicines.map((m) => (m.key === key ? { ...m, ...changes } : m)) }));
  const remove = (key: string) => update((f) => ({ ...f, medicines: f.medicines.filter((m) => m.key !== key) }));
  const add = () => update((f) => ({ ...f, medicines: [...f.medicines, newMedicine()] }));
  const toggleTime = (m: MedicineForm, t: MedTime) =>
    patch(m.key, { times: m.times.includes(t) ? m.times.filter((x) => x !== t) : [...m.times, t] });

  return (
    <div className="list">
      <div className="notice sage">
        Add every regular medicine. Mark it <strong>critical</strong> if missing it should alert you (e.g. BP, sugar,
        heart).
      </div>

      <AnimatePresence initial={false}>
        {form.medicines.map((m, i) => (
          <motion.div
            key={m.key}
            layout
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -30, height: 0, marginTop: 0 }}
            transition={{ duration: 0.25 }}
            className="row-card"
          >
            <div className="row-top">
              <Field label={`Medicine ${i + 1}`}>
                <Input value={m.name} onChange={(e) => patch(m.key, { name: e.target.value })} placeholder="e.g. Metformin 500mg" />
              </Field>
              <button type="button" className="icon-btn" onClick={() => remove(m.key)} aria-label="Remove medicine">
                <Trash2 size={16} />
              </button>
            </div>
            <Field label="When? (tick all)" error={errors[`medicines.${i}.times`]}>
              <div className="chips">
                {MED_TIMES.map((t) => (
                  <button
                    type="button"
                    key={t.value}
                    className={`chip ${m.times.includes(t.value) ? "on" : ""}`}
                    onClick={() => toggleTime(m, t.value)}
                  >
                    {t.label}
                  </button>
                ))}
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
      {form.medicines.length === 0 && <p className="hint">No regular medicines? You can skip this step.</p>}
    </div>
  );
}
