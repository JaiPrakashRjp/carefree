const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "carecall_token";

export type Role = "super_admin" | "admin";

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export const ROLE_LABEL: Record<Role, string> = { super_admin: "Super admin", admin: "Admin" };

export class AuthError extends Error {}

// Session storage: cleared when the browser tab closes. Wrapped because storage can be blocked.
export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

export function clearToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export async function errorMessage(res: Response): Promise<string> {
  const body = await res.json().catch(() => ({}));
  if (typeof body.detail === "string") return body.detail;
  if (Array.isArray(body.detail) && body.detail[0]?.msg) return String(body.detail[0].msg).replace(/^Value error, /, "");
  return `Request failed (${res.status})`;
}

/** fetch with the login token. A 401 clears the session and throws AuthError. */
export async function authFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  if (!token) throw new AuthError("Not logged in");
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    });
  } catch {
    throw new Error("Could not reach the ParentVox server. Is the backend running?");
  }
  if (res.status === 401) {
    clearToken();
    throw new AuthError(await errorMessage(res));
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export async function login(email: string, password: string): Promise<StaffUser> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error("Could not reach the ParentVox server. Is the backend running?");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  const body = (await res.json()) as { access_token: string; user: StaffUser };
  setToken(body.access_token);
  return body.user;
}

export const fetchMe = () => authFetch<StaffUser>("/api/auth/me");

export const changePassword = (current_password: string, new_password: string) =>
  authFetch<void>("/api/auth/change-password", { method: "POST", body: JSON.stringify({ current_password, new_password }) });

export const listUsers = () => authFetch<StaffUser[]>("/api/admin/users");

export const createUser = (data: { email: string; name: string; password: string; role: Role }) =>
  authFetch<StaffUser>("/api/admin/users", { method: "POST", body: JSON.stringify(data) });

export const updateUser = (id: string, data: { role?: Role; is_active?: boolean }) =>
  authFetch<StaffUser>(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(data) });
