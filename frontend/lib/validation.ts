import { isValidPhoneNumber } from "libphonenumber-js";
import { courseError } from "./medicines";
import { allParents, parentLabel, parentView } from "./parents";
import type { MedicineForm, SignupForm } from "./types";

const E164 = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const cleanPhone = (v: string) => v.replace(/[\s\-()]/g, "");
export const isPhone = (v: string) => {
  const p = cleanPhone(v);
  if (!E164.test(p) || !isValidPhoneNumber(p)) return false;
  return !p.startsWith("+91") || /^\+91[6-9]\d{9}$/.test(p); // Indian mobiles: 10 digits starting 6-9
};
const PHONE_ERROR = "Enter a valid number for the selected country";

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
    if (!isPhone(f.child.whatsapp)) e["child.whatsapp"] = PHONE_ERROR;
    if (!EMAIL.test(f.child.email.trim())) e["child.email"] = "Enter a valid email address";
    if (f.child.password.length < 8) e["child.password"] = "At least 8 characters";
    if (!f.child.summary_time) e["child.summary_time"] = "Pick a time";
  }

  if (step === 1) {
    req("parent.name", f.parent.name, "Parent's name");
    req("parent.call_name", f.parent.call_name, "What to call them", 1);
    req("parent.language", f.parent.language, "Language");
    req("parent.address", f.parent.address, "Address", 5);
    if (!f.parent.checkin_time) e["parent.checkin_time"] = "Pick a time";
    if (!isPhone(f.parent.whatsapp)) e["parent.whatsapp"] = PHONE_ERROR;
    else if (cleanPhone(f.parent.whatsapp) === cleanPhone(f.child.whatsapp))
      e["parent.whatsapp"] = "Must be different from your number";
  }

  if (step === 2) {
    if (f.health.hospital_phone && !E164.test(cleanPhone(f.health.hospital_phone)))
      e["health.hospital_phone"] = "Include country code, e.g. +91…";
  }

  if (step === 3) {
    f.medicines.forEach((m, i) => {
      if (!m.name.trim()) return;
      if (m.times.filter(Boolean).length === 0) e[`medicines.${i}.times`] = "Add at least one time";
      else if (new Set(m.times).size !== m.times.length) e[`medicines.${i}.times`] = "The same time is added twice";
      const course = courseError(m);
      if (course) e[`medicines.${i}.course`] = course;
    });
  }

  if (step === 4) {
    if (f.contacts.length < 2) e["contacts"] = "Add at least 2 emergency contacts";
    const seen = new Set<string>();
    f.contacts.forEach((c, i) => {
      req(`contacts.${i}.name`, c.name, "Name");
      if (!isPhone(c.phone)) e[`contacts.${i}.phone`] = PHONE_ERROR;
      else if (seen.has(cleanPhone(c.phone))) e[`contacts.${i}.phone`] = "Duplicate number";
      seen.add(cleanPhone(c.phone));
    });
    if (!f.consent.parent_agrees) e["consent.parent_agrees"] = "Required";
    if (!f.consent.not_medical_advice) e["consent.not_medical_advice"] = "Required";
  }

  return e;
}

/** Checks for one parent's step (Your parent, Health, Medicines), plus "each parent has their own number". */
export function validateParentStep(step: number, f: SignupForm, i: number): Errors {
  const e = validateStep(step, parentView(f, i));
  if (step !== 1 || e["parent.whatsapp"]) return e;
  const parents = allParents(f);
  const mine = cleanPhone(parents[i].whatsapp);
  const twin = parents.findIndex((p, j) => j < i && cleanPhone(p.whatsapp) === mine);
  if (twin >= 0) e["parent.whatsapp"] = `Same number as ${parentLabel(parents[twin], twin)}. Each parent needs their own WhatsApp.`;
  return e;
}

const cleanMedicines = (meds: MedicineForm[]) =>
  meds.filter((m) => m.name.trim()).map((m) => ({ ...m, name: m.name.trim(), dose: m.dose.trim(), times: m.times.filter(Boolean), start_date: m.start_date || null, end_date: m.end_date || null }));

/** Normalise phone fields before sending. */
export function normalise(f: SignupForm): SignupForm {
  return {
    ...f,
    child: { ...f.child, whatsapp: cleanPhone(f.child.whatsapp), email: f.child.email.trim().toLowerCase() },
    parent: { ...f.parent, whatsapp: cleanPhone(f.parent.whatsapp) },
    health: { ...f.health, hospital_phone: cleanPhone(f.health.hospital_phone) },
    medicines: cleanMedicines(f.medicines),
    more_parents: f.more_parents.map((b) => ({
      ...b,
      parent: { ...b.parent, whatsapp: cleanPhone(b.parent.whatsapp) },
      health: { ...b.health, hospital_phone: cleanPhone(b.health.hospital_phone) },
      medicines: cleanMedicines(b.medicines),
    })),
    contacts: f.contacts.map((c) => ({ ...c, phone: cleanPhone(c.phone) })),
  };
}
