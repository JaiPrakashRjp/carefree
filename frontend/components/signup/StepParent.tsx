import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { LANGUAGES, LIVES_WITH, PHONE_HINT } from "@/lib/constants";
import type { ParentForm } from "@/lib/types";
import type { StepProps } from "./stepProps";

export function StepParent({ form, update, errors }: StepProps) {
  const p = form.parent;
  const set = <K extends keyof ParentForm>(key: K, value: ParentForm[K]) =>
    update((f) => ({ ...f, parent: { ...f.parent, [key]: value } }));

  return (
    <div className="grid-2">
      <Field label="Parent's full name" error={errors["parent.name"]}>
        <Input value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Sita Sharma" invalid={!!errors["parent.name"]} />
      </Field>
      <Field label="What should we call them?" error={errors["parent.call_name"]} hint="e.g. Amma ji, Papa, Sharma ji">
        <Input value={p.call_name} onChange={(e) => set("call_name", e.target.value)} placeholder="Amma ji" invalid={!!errors["parent.call_name"]} />
      </Field>
      <Field label="Parent's WhatsApp number" error={errors["parent.whatsapp"]} hint={PHONE_HINT}>
        <Input
          value={p.whatsapp}
          onChange={(e) => set("whatsapp", e.target.value)}
          placeholder="+91 98765 43210"
          inputMode="tel"
          invalid={!!errors["parent.whatsapp"]}
        />
      </Field>
      <Field label="Language they speak" error={errors["parent.language"]}>
        <Select
          value={p.language}
          onChange={(e) => set("language", e.target.value)}
          options={LANGUAGES}
          placeholder="Select language"
          invalid={!!errors["parent.language"]}
        />
      </Field>

      <Field label="Who do they live with?" className="span-2">
        <div className="choice-grid">
          {LIVES_WITH.map((o) => (
            <button
              type="button"
              key={o.value}
              className={`choice ${p.lives_with === o.value ? "on" : ""}`}
              onClick={() => set("lives_with", o.value)}
            >
              <strong>{o.label}</strong>
              <span>{o.hint}</span>
            </button>
          ))}
        </div>
      </Field>

      <Field label="Full address" error={errors["parent.address"]} hint="Used only in an emergency" className="span-2">
        <Textarea
          value={p.address}
          onChange={(e) => set("address", e.target.value)}
          placeholder="House no., street, area, city, PIN"
          invalid={!!errors["parent.address"]}
        />
      </Field>
      <Field label="Morning message time (India time)" hint="When should the daily check-in arrive?">
        <Input type="time" value={p.checkin_time} onChange={(e) => set("checkin_time", e.target.value)} />
      </Field>
    </div>
  );
}
