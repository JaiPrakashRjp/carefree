// Mirrors backend/app/schemas/signup.py — keep in sync.

export type Condition =
  | "diabetes"
  | "bp"
  | "heart"
  | "thyroid"
  | "arthritis"
  | "asthma"
  | "memory"
  | "other";

export type MedicineKind = "tablet" | "capsule" | "syrup" | "injection" | "drops" | "inhaler" | "ointment" | "other";
export type Food = "before" | "after" | "with";
export type LivesWith = "alone" | "spouse" | "helper" | "family";

export interface ChildForm {
  name: string;
  relation: string;
  whatsapp: string;
  country: string; // country name, from the phone number's country
  city: string;
  timezone: string; // IANA, e.g. America/New_York
  summary_time: string; // HH:MM in the child's time zone
  email: string;
  password: string;
  countryCode?: string; // client-only: country chosen for the phone number (ISO, e.g. "US")
}

export interface ParentForm {
  name: string;
  call_name: string;
  whatsapp: string;
  language: string;
  lives_with: LivesWith;
  address: string;
  checkin_time: string; // HH:MM in the parent's time zone
  timezone: string;
  countryCode?: string; // client-only
}

export interface HealthForm {
  conditions: Condition[];
  other_conditions: string;
  hospital_name: string;
  hospital_phone: string;
}

export interface MedicineForm {
  key: string; // client-only, for list rendering
  name: string;
  kind: MedicineKind;
  dose: string;
  times: string[]; // HH:MM in the parent's time zone
  critical: boolean;
  food: Food | null; // null = doesn't matter
  start_date: string | null; // YYYY-MM-DD; both null = every day, ongoing
  end_date: string | null; // last day of reminders
}

export interface ContactForm {
  key: string; // client-only
  name: string;
  phone: string;
  relation: string;
  near_parent: boolean;
}

export interface ConsentForm {
  parent_agrees: boolean;
  not_medical_advice: boolean;
}

/** One more parent in the same sign-up (e.g. Appa after Amma), with their own health and medicines. */
export interface ParentBundleForm {
  key: string; // client-only
  parent: ParentForm;
  health: HealthForm;
  medicines: MedicineForm[];
}

export interface SignupForm {
  child: ChildForm;
  parent: ParentForm; // the first parent
  health: HealthForm;
  medicines: MedicineForm[];
  more_parents: ParentBundleForm[];
  contacts: ContactForm[];
  consent: ConsentForm;
}

export interface SignupResponse {
  family_id: string;
  parent_id: string;
  parent_ids: string[];
  message: string;
}
