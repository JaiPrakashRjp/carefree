// Family dashboard (the son / daughter). Separate login from the ParentVox team portal.

import type { ContactOut, ConversationDay, ConversationOut, FamilyDetail, MedicineInput } from "./adminApi";
import { errorMessage } from "./auth";
import type { HealthForm, MedicineForm, ParentForm } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "parentvox_family_token";

export class FamilyAuthError extends Error {}

// Kept across browser restarts (families come back often); the token itself expires.
export function getFamilyToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setFamilyToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

export function familyLogout(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getFamilyToken();
  if (!token) throw new FamilyAuthError("Please log in");
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    });
  } catch {
    throw new Error("Could not reach ParentVox. Please check your internet and try again.");
  }
  if (res.status === 401) {
    familyLogout();
    throw new FamilyAuthError(await errorMessage(res));
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export async function familyLogin(email: string, password: string): Promise<{ child_name: string }> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/family/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error("Could not reach ParentVox. Please check your internet and try again.");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  const body = (await res.json()) as { access_token: string; child_name: string };
  setFamilyToken(body.access_token);
  return body;
}

export const fetchMyFamily = () => call<FamilyDetail>("/api/family/me");

export const updateMyFamily = (data: { child_name?: string; relation?: string; city?: string; timezone?: string; summary_time?: string }) =>
  call<FamilyDetail>("/api/family/me", { method: "PATCH", body: JSON.stringify(data) });

export const updateMyParent = (parentId: string, data: Record<string, unknown>) =>
  call<FamilyDetail>(`/api/family/parents/${parentId}`, { method: "PATCH", body: JSON.stringify(data) });

export const saveMyMedicines = (parentId: string, meds: MedicineInput[]) =>
  call<FamilyDetail>(`/api/family/parents/${parentId}/medicines`, { method: "PUT", body: JSON.stringify(meds) });

export const saveMyContacts = (contacts: Pick<ContactOut, "name" | "phone" | "relation" | "near_parent">[]) =>
  call<FamilyDetail>("/api/family/contacts", { method: "PUT", body: JSON.stringify({ contacts }) });

/** One page of messages, newest last. `day` (YYYY-MM-DD) shows only that day; `before` loads older ones. */
export const fetchMyParentConversation = (parentId: string, opts: { day?: string; before?: string } = {}) => {
  const q = new URLSearchParams({ limit: "60" });
  if (opts.day) q.set("day", opts.day);
  if (opts.before) q.set("before", opts.before);
  return call<ConversationOut>(`/api/family/parents/${parentId}/conversation?${q}`);
};

/** Days that have messages, newest first (for the calendar). */
export const fetchMyParentDays = (parentId: string) =>
  call<ConversationDay[]>(`/api/family/parents/${parentId}/conversation/days`);

export const changeFamilyPassword = (current_password: string, new_password: string) =>
  call<void>("/api/family/change-password", { method: "POST", body: JSON.stringify({ current_password, new_password }) });

/** Add one more parent to this family (with their health details and medicines). Contacts are shared. */
export const addMyParent = (data: { parent: ParentForm; health: HealthForm; medicines: MedicineForm[] }) =>
  call<FamilyDetail>("/api/family/parents", { method: "POST", body: JSON.stringify(data) });

/** Remove a parent for good (their medicines, check-ins and messages too). */
export const removeMyParent = (parentId: string) => call<FamilyDetail>(`/api/family/parents/${parentId}`, { method: "DELETE" });
