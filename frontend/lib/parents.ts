import { uid } from "./id";
import type { MedicineForm, ParentBundleForm, ParentForm, SignupForm } from "./types";

/** One sign-up can add up to 4 parents (e.g. both parents and both in-laws). Matches the backend limit. */
export const MAX_PARENTS = 4;

/** Steps whose fields belong to one parent (Your parent, Health, Medicines). */
export const PARENT_STEPS = [1, 2, 3];

export const parentCount = (f: SignupForm) => 1 + f.more_parents.length;

export const allParents = (f: SignupForm): ParentForm[] => [f.parent, ...f.more_parents.map((b) => b.parent)];

/** "Amma", or the full name, or "Parent 2" while nothing is typed yet. */
export const parentLabel = (p: ParentForm, i: number) => p.call_name.trim() || p.name.trim().split(" ")[0] || `Parent ${i + 1}`;

/** "Amma", "Amma and Appa", "Amma, Appa and Ajji". */
export const joinNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** The form as the step components see it, with parent i in the parent / health / medicines slots. */
export function parentView(f: SignupForm, i: number): SignupForm {
  if (i === 0) return f;
  const b = f.more_parents[i - 1];
  return { ...f, parent: b.parent, health: b.health, medicines: b.medicines };
}

/** Write a step's changes to parent i back into the real form. */
export function withParentView(f: SignupForm, i: number, v: SignupForm): SignupForm {
  if (i === 0) return v;
  const more = f.more_parents.map((b, j) => (j === i - 1 ? { ...b, parent: v.parent, health: v.health, medicines: v.medicines } : b));
  return { ...f, more_parents: more };
}

/** A new parent pre-filled from the first one: usually the same home, language and time zone. */
export function newParentBundle(f: SignupForm, medicine: () => MedicineForm): ParentBundleForm {
  const first = f.parent;
  return {
    key: uid(),
    parent: {
      name: "", call_name: "", whatsapp: "", language: first.language, lives_with: first.lives_with === "alone" ? "spouse" : first.lives_with,
      address: first.address, checkin_time: first.checkin_time, timezone: first.timezone, countryCode: first.countryCode,
    },
    health: { conditions: [], other_conditions: "", hospital_name: f.health.hospital_name, hospital_phone: "" },
    medicines: [medicine()],
  };
}
