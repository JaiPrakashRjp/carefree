import type { CountryCode } from "libphonenumber-js";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { PhoneInput, TimeZoneSelect } from "@/components/ui/PhoneInput";
import { TimePair } from "@/components/ui/TimePair";
import { LANGUAGE_NATIVE, LANGUAGES, LIVES_WITH, PHONE_HINT } from "@/lib/constants";
import type { ParentForm } from "@/lib/types";
import type { StepProps } from "./stepProps";
import { MORNING_PRESETS, TimePicker } from "@/components/ui/TimePicker";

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
        <PhoneInput
          value={p.whatsapp}
          onChange={(v) => set("whatsapp", v)}
          onCountryChange={(code) => set("countryCode", code)}
          defaultCountry={(p.countryCode ?? "IN") as CountryCode}
          placeholder="98765 43210"
          invalid={!!errors["parent.whatsapp"]}
        />
      </Field>
      <Field label="Parent's time zone" hint="Their messages and medicine reminders follow this time.">
        <TimeZoneSelect country={p.countryCode ?? "IN"} value={p.timezone} onChange={(tz) => set("timezone", tz)} />
      </Field>
      <Field label="Language they speak" error={errors["parent.language"]} hint="All messages and voice notes will be in this language." className="span-2">
        <div className="lang-pick" role="radiogroup" aria-label="Language they speak">
          {LANGUAGES.map((l) => (
            <button
              type="button"
              key={l}
              role="radio"
              aria-checked={p.language === l}
              className={`lang-opt ${p.language === l ? "on" : ""}`}
              onClick={() => set("language", l)}
            >
              <strong>{LANGUAGE_NATIVE[l] ?? l}</strong>
              {LANGUAGE_NATIVE[l] && LANGUAGE_NATIVE[l] !== l && <span>{l}</span>}
            </button>
          ))}
        </div>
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
      <Field label="Good morning message time (their time)" error={errors["parent.checkin_time"]} hint="A warm greeting every day.">
        <TimePicker value={p.checkin_time} onChange={(v) => set("checkin_time", v)} presets={MORNING_PRESETS} invalid={!!errors["parent.checkin_time"]} />
      </Field>
      <div className="span-2">
        <TimePair hhmm={p.checkin_time} parentTz={p.timezone} childTz={form.child.timezone} parentName={p.call_name} />
      </div>
    </div>
  );
}
