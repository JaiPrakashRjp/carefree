import type { Condition, LivesWith, MedTime } from "./types";

export const RELATIONS = ["Son", "Daughter", "Son-in-law", "Daughter-in-law", "Grandchild", "Other"];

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

export const MED_TIMES: { value: MedTime; label: string }[] = [
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "night", label: "Night" },
];

export const PHONE_HINT = "Include country code, e.g. +91 98765 43210";
