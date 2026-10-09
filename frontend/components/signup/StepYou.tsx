import type { CountryCode } from "libphonenumber-js";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { PhoneInput, TimeZoneSelect } from "@/components/ui/PhoneInput";
import { countryByCode, countryForZone } from "@/lib/countries";
import { PHONE_HINT, RELATIONS } from "@/lib/constants";
import type { ChildForm } from "@/lib/types";
import type { StepProps } from "./stepProps";
import { EVENING_PRESETS, TimePicker } from "@/components/ui/TimePicker";

export function StepYou({ form, update, errors }: StepProps) {
  const c = form.child;
  const set = <K extends keyof ChildForm>(key: K, value: ChildForm[K]) =>
    update((f) => ({ ...f, child: { ...f.child, [key]: value } }));
  const countryCode = (countryForZone(c.timezone) ?? "IN") as CountryCode;
  const onCountry = (code: CountryCode) =>
    update((f) => ({ ...f, child: { ...f.child, country: countryByCode(code)?.name ?? code, countryCode: code } }));
  const shownCountry = (c.countryCode ?? countryCode) as CountryCode;

  return (
    <div className="grid-2">
      <Field label="Your name" error={errors["child.name"]}>
        <Input value={c.name} onChange={(e) => set("name", e.target.value)} placeholder="Rahul Sharma" invalid={!!errors["child.name"]} />
      </Field>
      <Field label="Your relation to the parent" error={errors["child.relation"]}>
        <div className="chips" role="radiogroup" aria-label="Your relation to the parent">
          {RELATIONS.map((r) => (
            <button
              type="button"
              key={r}
              role="radio"
              aria-checked={c.relation === r}
              className={`chip ${c.relation === r ? "on" : ""}`}
              onClick={() => set("relation", r)}
            >
              {r}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Your WhatsApp number" error={errors["child.whatsapp"]} hint={`Daily updates & alerts go here. ${PHONE_HINT}`}>
        <PhoneInput
          value={c.whatsapp}
          onChange={(v) => set("whatsapp", v)}
          onCountryChange={onCountry}
          defaultCountry={countryCode}
          placeholder="415 555 0100"
          invalid={!!errors["child.whatsapp"]}
        />
      </Field>
      <Field label="Your time zone" hint="Your daily summary and alerts follow this time.">
        <TimeZoneSelect country={shownCountry} value={c.timezone} onChange={(tz) => set("timezone", tz)} />
      </Field>

      <Field label="City (optional)">
        <Input value={c.city} onChange={(e) => set("city", e.target.value)} placeholder="San Jose" />
      </Field>
      <Field label="Daily summary time (your time)" error={errors["child.summary_time"]} hint="When should we send you the update about your parent's day?">
        <TimePicker value={c.summary_time} onChange={(v) => set("summary_time", v)} presets={EVENING_PRESETS} invalid={!!errors["child.summary_time"]} />
      </Field>

      <div className="notice sage span-2">
        🔐 Create your login. You will use it to see your parent&apos;s day and change medicines and times later.
      </div>
      <Field label="Email" error={errors["child.email"]}>
        <Input
          type="email"
          autoComplete="email"
          value={c.email}
          onChange={(e) => set("email", e.target.value)}
          placeholder="you@example.com"
          invalid={!!errors["child.email"]}
        />
      </Field>
      <Field label="Password" error={errors["child.password"]} hint="At least 8 characters">
        <PasswordInput
          autoComplete="new-password"
          value={c.password}
          onChange={(e) => set("password", e.target.value)}
          invalid={!!errors["child.password"]}
        />
      </Field>
    </div>
  );
}
