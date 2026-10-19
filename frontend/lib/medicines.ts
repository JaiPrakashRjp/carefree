import type { MedicineInput, MedicineOut } from "./adminApi";
import { uid } from "./id";
import type { Food, MedicineForm, MedicineKind } from "./types";

export const FOOD_OPTIONS: { value: Food | null; label: string }[] = [
  { value: null, label: "Doesn't matter" },
  { value: "before", label: "🍽️ Before food" },
  { value: "after", label: "🍛 After food" },
  { value: "with", label: "🥣 With food" },
];

export const FOOD_TEXT: Record<Food, string> = { before: "before food", after: "after food", with: "with food" };

/** Today as YYYY-MM-DD (local date of this browser). */
export const todayIso = () => new Intl.DateTimeFormat("en-CA").format(new Date());

/** "2026-10-24" → "24 Oct" */
export const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/** Reminders go out on `day` (inside the From–To course, if one is set). Matches the backend. */
export const activeOn = (m: { start_date: string | null; end_date: string | null }, day: string) =>
  (!m.start_date || m.start_date <= day) && (!m.end_date || day <= m.end_date);

/** Problem with a medicine's From–To course, or null. */
export function courseError(m: MedicineForm): string | null {
  if (!m.start_date && !m.end_date) return null;
  if (!m.start_date) return "Pick the From date";
  if (!m.end_date) return "Pick the To date (the last day of the course)";
  if (m.end_date < m.start_date) return "The To date must be on or after the From date";
  return null;
}

/** API medicine → editor row. */
export const medicineFromOut = (m: MedicineOut): MedicineForm => ({
  key: uid(), name: m.name, kind: m.kind as MedicineKind, dose: m.dose ?? "", times: m.times, critical: m.critical,
  food: m.food ?? null, start_date: m.start_date ?? null, end_date: m.end_date ?? null,
});

/** Editor row → API medicine. */
export const medicineToInput = (m: MedicineForm): MedicineInput => ({
  name: m.name.trim(), kind: m.kind, dose: m.dose.trim(), times: m.times.filter(Boolean), critical: m.critical,
  food: m.food, start_date: m.start_date || null, end_date: m.end_date || null,
});
