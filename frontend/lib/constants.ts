import type { Condition, LivesWith } from "./types";

export const RELATIONS = ["Son", "Daughter", "Son-in-law", "Daughter-in-law", "Grandchild", "Other"];

/** Each language written in its own script, so parents' families recognise it at a glance. */
export const LANGUAGE_NATIVE: Record<string, string> = {
  Hindi: "हिन्दी", English: "English", Tamil: "தமிழ்", Telugu: "తెలుగు", Marathi: "मराठी", Bengali: "বাংলা",
  Gujarati: "ગુજરાતી", Kannada: "ಕನ್ನಡ", Malayalam: "മലയാളം", Punjabi: "ਪੰਜਾਬੀ", Odia: "ଓଡ଼ିଆ",
};

export const LANGUAGES = [
  "Hindi",
  "English",
  "Tamil",
  "Telugu",
  "Marathi",
  "Bengali",
  "Gujarati",
  "Kannada",
  "Malayalam",
  "Punjabi",
  "Odia",
];

export const LIVES_WITH: { value: LivesWith; label: string; hint: string }[] = [
  { value: "alone", label: "Alone", hint: "No one at home" },
  { value: "spouse", label: "With spouse", hint: "Husband / wife" },
  { value: "helper", label: "With a helper", hint: "Maid or caretaker" },
  { value: "family", label: "With family", hint: "Other relatives" },
];

export const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "diabetes", label: "Diabetes" },
  { value: "bp", label: "Blood pressure" },
  { value: "heart", label: "Heart" },
  { value: "thyroid", label: "Thyroid" },
  { value: "arthritis", label: "Arthritis / knee pain" },
  { value: "asthma", label: "Asthma" },
  { value: "memory", label: "Memory problems" },
  { value: "other", label: "Other" },
];


export const PHONE_HINT = "Choose the country, then type the number.";

export const MEDICINE_KINDS: { value: import("./types").MedicineKind; label: string }[] = [
  { value: "tablet", label: "💊 Tablet" },
  { value: "capsule", label: "💊 Capsule" },
  { value: "syrup", label: "🧴 Syrup" },
  { value: "injection", label: "💉 Injection" },
  { value: "drops", label: "💧 Drops" },
  { value: "inhaler", label: "🌬️ Inhaler" },
  { value: "ointment", label: "🧴 Ointment" },
  { value: "other", label: "Other" },
];
