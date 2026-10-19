import { medicineToInput } from "./medicines";
import type { HealthForm, MedicineForm, SignupForm, SignupResponse } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {}

const blankToNull = (v: string) => (v.trim() === "" ? null : v.trim());

const healthPayload = (h: HealthForm) => ({
  conditions: h.conditions,
  other_conditions: blankToNull(h.other_conditions),
  hospital_name: blankToNull(h.hospital_name),
  hospital_phone: blankToNull(h.hospital_phone),
});

/** Every medicine field the backend takes (food and From–To course included); unnamed rows are skipped. */
const medicinesPayload = (meds: MedicineForm[]) =>
  meds.filter((m) => m.name.trim() !== "").map((m) => ({ ...medicineToInput(m), dose: blankToNull(m.dose) }));

/** Converts the form into the exact JSON the backend expects. */
function toPayload(form: SignupForm) {
  return {
    child: { ...form.child, city: blankToNull(form.child.city) },
    parent: form.parent,
    health: healthPayload(form.health),
    medicines: medicinesPayload(form.medicines),
    // Appa, Ajji… added with "Add another parent" on the same form.
    more_parents: form.more_parents.map((b) => ({
      parent: b.parent,
      health: healthPayload(b.health),
      medicines: medicinesPayload(b.medicines),
    })),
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
