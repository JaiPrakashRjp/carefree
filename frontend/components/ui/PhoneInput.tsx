"use client";

import { AsYouType, type CountryCode } from "libphonenumber-js";
import { useEffect, useMemo, useState } from "react";
import { CountryPicker } from "@/components/ui/CountryPicker";
import { registerControl } from "@/components/ui/Field";
import { countryByCode, splitPhone, zonesForCountry } from "@/lib/countries";

interface PhoneInputProps {
  /** Full number in international format, e.g. "+919876543210" ("" while empty). */
  value: string;
  onChange: (e164: string) => void;
  /** Called when the country changes, so the caller can pick a time zone. */
  onCountryChange?: (country: CountryCode) => void;
  defaultCountry?: CountryCode;
  invalid?: boolean;
  placeholder?: string;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

/** Country (flag + dialling code, every country) and the local number. Emits the full +E.164 number. */
export function PhoneInput({
  value, onChange, onCountryChange, defaultCountry = "IN", invalid, placeholder, ...aria
}: PhoneInputProps) {
  const initial = useMemo(() => splitPhone(value, defaultCountry), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [country, setCountry] = useState<CountryCode>(initial.country);
  const [national, setNational] = useState(initial.national);

  // The caller may change the default after mount (e.g. country detected from the browser) while the box is empty.
  useEffect(() => {
    if (!value && !national) setCountry(defaultCountry);
  }, [defaultCountry]); // eslint-disable-line react-hooks/exhaustive-deps

  const emit = (c: CountryCode, digits: string) => onChange(digits ? `+${countryByCode(c)?.dial}${digits}` : "");

  return (
    <div className={`phone-input ${invalid ? "has-err" : ""}`}>
      <CountryPicker
        variant="dial"
        value={country}
        onChange={(c) => {
          setCountry(c);
          emit(c, national);
          onCountryChange?.(c);
        }}
      />
      <input
        {...aria}
        className="phone-number"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={placeholder ?? "Phone number"}
        value={new AsYouType(country).input(national)}
        onChange={(e) => {
          // Pasted full numbers (+91…) are split into country + local digits.
          const raw = e.target.value.trim();
          if (raw.startsWith("+")) {
            const split = splitPhone(raw.replace(/[^\d+]/g, ""), country);
            setCountry(split.country);
            setNational(split.national);
            emit(split.country, split.national);
            if (split.country !== country) onCountryChange?.(split.country);
            return;
          }
          const digits = raw.replace(/\D/g, "").replace(/^0+/, ""); // drop trunk 0 (e.g. 098…)
          setNational(digits);
          emit(country, digits);
        }}
      />
    </div>
  );
}

interface ZoneSelectProps {
  country: string;
  value: string;
  onChange: (tz: string) => void;
  id?: string;
  "aria-describedby"?: string;
}

/** Time zones of the chosen country. Countries with one zone show it as text. */
export function TimeZoneSelect({ country, value, onChange, ...aria }: ZoneSelectProps) {
  const zones = zonesForCountry(country);
  // Keep the value valid for the country (e.g. after switching India → USA).
  useEffect(() => {
    if (zones.length && !zones.some((z) => z.id === value)) onChange(zones[0].id);
  }, [country]); // eslint-disable-line react-hooks/exhaustive-deps

  if (zones.length <= 1) {
    return <div className="input tz-fixed" {...aria}>{zones[0]?.label ?? value}</div>;
  }
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} {...aria}>
      {zones.map((z) => (
        <option key={z.id} value={z.id}>
          {z.label}
        </option>
      ))}
    </select>
  );
}

/** Country picker (flag + name, searchable), e.g. to choose a time zone's country. */
export function CountrySelect({ value, onChange, ...aria }: { value: string; onChange: (code: CountryCode) => void; id?: string }) {
  return <CountryPicker variant="name" value={value} onChange={onChange} {...aria} />;
}

registerControl(PhoneInput);
registerControl(CountrySelect);
registerControl(TimeZoneSelect);
