import type { SignupForm } from "./types";

const E164 = /^\+[1-9]\d{7,14}$/;

export const cleanPhone = (v: string) => v.replace(/[\s\-()]/g, "");
export const isPhone = (v: string) => {
  const p = cleanPhone(v);
  if (!E164.test(p)) return false;
  return !p.startsWith("+91") || /^\+91[6-9]\d{9}$/.test(p); // Indian mobiles: 10 digits starting 6-9
};

export type Errors = Record<string, string>;

/** Client-side checks per step (the backend validates again). Returns field-path → message. */
export function validateStep(step: number, f: SignupForm): Errors {
  const e: Errors = {};
  const req = (path: string, value: string, label: string, min = 2) => {
    if (value.trim().length < min) e[path] = `${label} is required`;
  };

  if (step === 0) {
    req("child.name", f.child.name, "Your name");
    req("child.relation", f.child.relation, "Relation");
    req("child.country", f.child.country, "Country");
    if (!isPhone(f.child.whatsapp)) e["child.whatsapp"] = "Enter a valid WhatsApp number with country code (India: +91 and 10 digits)";
  }

  if (step === 1) {
    req("parent.name", f.parent.name, "Parent's name");
    req("parent.call_name", f.parent.call_name, "What to call them", 1);
    req("parent.language", f.parent.language, "Language");
    req("parent.address", f.parent.address, "Address", 5);
    if (!isPhone(f.parent.whatsapp)) e["parent.whatsapp"] = "Enter a valid WhatsApp number with country code (India: +91 and 10 digits)";
    else if (cleanPhone(f.parent.whatsapp) === cleanPhone(f.child.whatsapp))
      e["parent.whatsapp"] = "Must be different from your number";
  }

  if (step === 2) {
    if (f.health.hospital_phone && !E164.test(cleanPhone(f.health.hospital_phone)))
      e["health.hospital_phone"] = "Include country code, e.g. +91…";
  }

  if (step === 3) {
    f.medicines.forEach((m, i) => {
      if (m.name.trim() && m.times.length === 0) e[`medicines.${i}.times`] = "Pick at least one time";
    });
  }

  if (step === 4) {
    if (f.contacts.length < 2) e["contacts"] = "Add at least 2 emergency contacts";
    const seen = new Set<string>();
    f.contacts.forEach((c, i) => {
      req(`contacts.${i}.name`, c.name, "Name");
      if (!isPhone(c.phone)) e[`contacts.${i}.phone`] = "Enter a valid number with country code (India: +91 and 10 digits)";
      else if (seen.has(cleanPhone(c.phone))) e[`contacts.${i}.phone`] = "Duplicate number";
      seen.add(cleanPhone(c.phone));
    });
    if (!f.consent.parent_agrees) e["consent.parent_agrees"] = "Required";
    if (!f.consent.not_medical_advice) e["consent.not_medical_advice"] = "Required";
  }

  return e;
}

/** Normalise phone fields before sending. */
export function normalise(f: SignupForm): SignupForm {
  return {
    ...f,
    child: { ...f.child, whatsapp: cleanPhone(f.child.whatsapp) },
    parent: { ...f.parent, whatsapp: cleanPhone(f.parent.whatsapp) },
    health: { ...f.health, hospital_phone: cleanPhone(f.health.hospital_phone) },
    contacts: f.contacts.map((c) => ({ ...c, phone: cleanPhone(c.phone) })),
  };
}
