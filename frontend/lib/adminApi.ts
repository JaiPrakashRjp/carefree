import { authFetch } from "./auth";

export interface ParentBrief {
  id: string;
  name: string;
  call_name: string;
  whatsapp: string;
  language: string;
  status: "awaiting_consent" | "active" | "stopped";
  last_inbound_at: string | null;
}

export interface FamilyOut {
  id: string;
  child_name: string;
  relation: string;
  whatsapp: string;
  country: string;
  timezone: string;
  created_at: string;
  parents: ParentBrief[];
}

export interface MessageOut {
  id: string;
  family_id: string;
  parent_id: string | null;
  party: "parent" | "child" | "contact";
  phone: string | null;
  direction: "inbound" | "outbound";
  kind: "text" | "voice" | "button" | "template";
  content: string | null;
  transcript: string | null;
  status: "received" | "sent" | "failed";
  created_at: string;
}

export interface ConversationOut {
  family: FamilyOut;
  parent: ParentBrief | null;
  messages: MessageOut[];
  has_more: boolean;
}

const convoQuery = (before?: string, day?: string) => {
  const q = new URLSearchParams();
  if (before) q.set("before", before);
  if (day) q.set("day", day);
  const s = q.toString();
  return s ? `?${s}` : "";
};

export interface ConversationDay { day: string; count: number }

export const fetchFamilies = () => authFetch<FamilyOut[]>("/api/admin/families");

export const fetchParentConversation = (parentId: string, before?: string, day?: string) =>
  authFetch<ConversationOut>(`/api/admin/parents/${parentId}/conversation${convoQuery(before, day)}`);

export const fetchParentDays = (parentId: string) =>
  authFetch<ConversationDay[]>(`/api/admin/parents/${parentId}/conversation/days`);

export const fetchFamilyDays = (familyId: string) =>
  authFetch<ConversationDay[]>(`/api/admin/families/${familyId}/conversation/days`);

export const resendInvites = (parentId: string) =>
  authFetch<{ sent: number; failed: number }>(`/api/admin/parents/${parentId}/resend-invites`, { method: "POST" });

export const fetchFamilyConversation = (familyId: string, before?: string, day?: string) =>
  authFetch<ConversationOut>(`/api/admin/families/${familyId}/conversation${convoQuery(before, day)}`);

// ── Family details (view + edit) ─────────────────────────────

/** A medicine as sent to the API (sign-up, family dashboard, staff editor). */
export interface MedicineInput { name: string; kind: string; dose: string; times: string[]; critical: boolean }

export interface MedicineOut { id: string; name: string; kind: string; dose: string | null; times: string[]; critical: boolean }
export interface DoseOut {
  dose_date: string; dose_time: string; medicines: string[]; status: "sent" | "taken" | "not_yet" | "missed";
  followup_sent_at: string | null;
}
export interface ContactOut {
  id: string; name: string; phone: string; relation: string | null; near_parent: boolean; priority: number; consent_status: string;
}
export interface DailyCheckOut {
  check_date: string; replied: boolean; sleep: string | null; food: string | null; pain: string | null; mood: string | null;
  notes: string | null; medicines_taken: string[]; medicines_missed: string[];
}
export interface MemoryOut { fact: string; created_at: string }
export interface AlertOut { level: string; reason: string; acknowledged_by: string | null; acknowledged_at: string | null; created_at: string }
export interface ParentDetail {
  id: string; name: string; call_name: string; whatsapp: string; language: string; lives_with: string; address: string;
  conditions: string[]; other_conditions: string | null; hospital_name: string | null; hospital_phone: string | null;
  checkin_time: string; timezone: string; status: "awaiting_consent" | "active" | "stopped"; consent_at: string | null;
  last_inbound_at: string | null; created_at: string; medicines: MedicineOut[]; today_doses: DoseOut[];
  recent_checks: DailyCheckOut[]; memories: MemoryOut[]; alerts: AlertOut[];
}
export interface FamilyDetail {
  id: string; child_name: string; relation: string; whatsapp: string; country: string; city: string | null; timezone: string;
  summary_time: string; email: string | null; created_at: string; parents: ParentDetail[]; contacts: ContactOut[];
}

export const fetchFamilyDetails = (familyId: string) => authFetch<FamilyDetail>(`/api/admin/families/${familyId}/details`);

export const updateFamily = (familyId: string, data: Partial<Pick<FamilyDetail, "child_name" | "relation" | "whatsapp" | "country" | "city" | "timezone">>) =>
  authFetch<FamilyDetail>(`/api/admin/families/${familyId}`, { method: "PATCH", body: JSON.stringify(data) });

export const updateParent = (parentId: string, data: Record<string, unknown>) =>
  authFetch<FamilyDetail>(`/api/admin/parents/${parentId}`, { method: "PATCH", body: JSON.stringify(data) });

export const replaceMedicines = (parentId: string, meds: MedicineInput[]) =>
  authFetch<FamilyDetail>(`/api/admin/parents/${parentId}/medicines`, { method: "PUT", body: JSON.stringify(meds) });

export const replaceContacts = (familyId: string, contacts: { name: string; phone: string; relation: string | null; near_parent: boolean }[]) =>
  authFetch<FamilyDetail>(`/api/admin/families/${familyId}/contacts`, { method: "PUT", body: JSON.stringify({ contacts }) });
