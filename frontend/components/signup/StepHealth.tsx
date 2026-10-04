import { motion } from "framer-motion";
import { Field, Input } from "@/components/ui/Field";
import { CONDITIONS } from "@/lib/constants";
import type { Condition, HealthForm } from "@/lib/types";
import type { StepProps } from "./stepProps";

export function StepHealth({ form, update, errors }: StepProps) {
  const h = form.health;
  const set = <K extends keyof HealthForm>(key: K, value: HealthForm[K]) =>
    update((f) => ({ ...f, health: { ...f.health, [key]: value } }));

  const toggle = (c: Condition) =>
    set("conditions", h.conditions.includes(c) ? h.conditions.filter((x) => x !== c) : [...h.conditions, c]);

  return (
    <div className="grid-2">
      <Field label="Health conditions (tick all that apply)" className="span-2">
        <div className="chips">
          {CONDITIONS.map((c) => (
            <motion.button
              type="button"
              key={c.value}
              whileTap={{ scale: 0.95 }}
              className={`chip ${h.conditions.includes(c.value) ? "on" : ""}`}
              onClick={() => toggle(c.value)}
            >
              {c.label}
            </motion.button>
          ))}
        </div>
      </Field>

      {h.conditions.includes("other") && (
        <Field label="Other conditions" className="span-2">
          <Input value={h.other_conditions} onChange={(e) => set("other_conditions", e.target.value)} placeholder="e.g. kidney stones" />
        </Field>
      )}

      <Field label="Nearest hospital (optional)">
        <Input value={h.hospital_name} onChange={(e) => set("hospital_name", e.target.value)} placeholder="City Hospital, Lucknow" />
      </Field>
      <Field label="Hospital phone (optional)" error={errors["health.hospital_phone"]}>
        <Input
          value={h.hospital_phone}
          onChange={(e) => set("hospital_phone", e.target.value)}
          placeholder="+91 522 123 4567"
          inputMode="tel"
          invalid={!!errors["health.hospital_phone"]}
        />
      </Field>
      <div className="notice warn span-2">
        Alongside never gives medical advice. We only check in and alert your family.
      </div>
    </div>
  );
}
