import type { SignupForm, SignupResponse } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {}

const blankToNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** Converts the form into the exact JSON the backend expects. */
function toPayload(form: SignupForm) {
  return {
    child: { ...form.child, city: blankToNull(form.child.city) },
    parent: form.parent,
    health: {
      conditions: form.health.conditions,
      other_conditions: blankToNull(form.health.other_conditions),
      hospital_name: blankToNull(form.health.hospital_name),
      hospital_phone: blankToNull(form.health.hospital_phone),
    },
    medicines: form.medicines
      .filter((m) => m.name.trim() !== "")
      .map(({ name, kind, dose, times, critical }) => ({ name: name.trim(), kind, dose: blankToNull(dose), times, critical })),
    contacts: form.contacts.map(({ name, phone, relation, near_parent }) => ({
      name,
      phone,
      relation: blankToNull(relation),
      near_parent,
    })),
    consent: form.consent,
  };
}

export async function submitSignup(form: SignupForm): Promise<SignupResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toPayload(form)),
    });
  } catch {
    throw new ApiError("Could not reach ParentVox. Please check your internet and try again.");
  }

  const body = await res.json().catch(() => ({}));
  if (res.ok) return body as SignupResponse;

  // FastAPI: 409 → { detail: "text" }, 422 → { detail: [{ loc, msg }] }
  const detail = body?.detail;
  if (typeof detail === "string") throw new ApiError(detail);
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    const where = Array.isArray(first.loc) ? first.loc.slice(1).join(" → ") : "";
    throw new ApiError(`${where ? `${where}: ` : ""}${String(first.msg).replace(/^Value error, /, "")}`);
  }
  throw new ApiError("Something went wrong. Please try again.");
}
