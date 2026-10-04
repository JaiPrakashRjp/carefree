import { Field, Input, Select } from "@/components/ui/Field";
import { PHONE_HINT, RELATIONS } from "@/lib/constants";
import type { ChildForm } from "@/lib/types";
import type { StepProps } from "./stepProps";

export function StepYou({ form, update, errors }: StepProps) {
  const set = (key: keyof ChildForm) => (e: { target: { value: string } }) =>
    update((f) => ({ ...f, child: { ...f.child, [key]: e.target.value } }));

  return (
    <div className="grid-2">
      <Field label="Your name" error={errors["child.name"]}>
        <Input value={form.child.name} onChange={set("name")} placeholder="Rahul Sharma" invalid={!!errors["child.name"]} />
      </Field>
      <Field label="Your relation to the parent" error={errors["child.relation"]}>
        <Select
          value={form.child.relation}
          onChange={set("relation")}
          options={RELATIONS}
          placeholder="Select"
          invalid={!!errors["child.relation"]}
        />
      </Field>
      <Field label="Your WhatsApp number" error={errors["child.whatsapp"]} hint={`Daily updates & alerts go here. ${PHONE_HINT}`} className="span-2">
        <Input
          value={form.child.whatsapp}
          onChange={set("whatsapp")}
          placeholder="+1 415 555 0100"
          inputMode="tel"
          invalid={!!errors["child.whatsapp"]}
        />
      </Field>
      <Field label="Country you live in" error={errors["child.country"]}>
        <Input value={form.child.country} onChange={set("country")} placeholder="USA" invalid={!!errors["child.country"]} />
      </Field>
      <Field label="City (optional)">
        <Input value={form.child.city} onChange={set("city")} placeholder="San Jose" />
      </Field>
      <div className="notice sage span-2">
        🕒 We detected your time zone as <strong>{form.child.timezone}</strong>. Daily updates arrive in the evening your
        time.
      </div>
    </div>
  );
}
