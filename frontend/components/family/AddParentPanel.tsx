"use client";

import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { newMedicine } from "@/components/family/MedicineEditor";
import { StepHealth } from "@/components/signup/StepHealth";
import { StepMedicines } from "@/components/signup/StepMedicines";
import { StepParent } from "@/components/signup/StepParent";
import type { FamilyDetail } from "@/lib/adminApi";
import { countryForZone } from "@/lib/countries";
import { addMyParent } from "@/lib/familyApi";
import type { SignupForm } from "@/lib/types";
import { cleanPhone, type Errors, normalise, validateStep } from "@/lib/validation";

export const ADD_STEPS = [
  { title: "Add a parent", sub: "Who we will check on every day." },
  { title: "Health", sub: "So the companion knows what to watch for." },
  { title: "Medicines", sub: "A reminder at the exact time for each one." },
];

/** The sign-up form's shape, so the sign-up steps can be reused. Only parent / health / medicines are edited here. */
function startForm(family: FamilyDetail): SignupForm {
  const first = family.parents[0];
  const tz = first?.timezone ?? "Asia/Kolkata";
  return {
    child: {
      name: family.child_name, relation: family.relation, whatsapp: family.whatsapp, country: family.country, city: family.city ?? "",
      timezone: family.timezone, summary_time: family.summary_time, email: family.email ?? "", password: "",
    },
    // Usually the same home, language and morning time as the parent already here.
    parent: {
      name: "", call_name: "", whatsapp: "", language: first?.language ?? "", lives_with: first ? "spouse" : "alone",
      address: first?.address ?? "", checkin_time: first?.checkin_time.slice(0, 5) ?? "09:00", timezone: tz, countryCode: countryForZone(tz) ?? "IN",
    },
    health: { conditions: [], other_conditions: "", hospital_name: first?.hospital_name ?? "", hospital_phone: "" },
    medicines: [newMedicine()],
    more_parents: [],
    contacts: [],
    consent: { parent_agrees: true, not_medical_advice: true },
  };
}

/** Family dashboard: add one more parent in three short steps (contacts and your details are already saved). */
export function AddParentPanel({
  family, step, onStep, onDone, onCancel,
}: {
  family: FamilyDetail;
  step: number;
  onStep: (s: number) => void;
  onDone: (f: FamilyDetail, newParentId: string | undefined, name: string) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<SignupForm>(() => startForm(family));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const update = (fn: (f: SignupForm) => SignupForm) => setForm((f) => fn(f));
  const isLast = step === ADD_STEPS.length - 1;

  const check = (): Errors => {
    const e = validateStep(step + 1, form); // sign-up steps 1–3 are parent, health, medicines
    if (step === 0 && !e["parent.whatsapp"]) {
      const mine = cleanPhone(form.parent.whatsapp);
      const twin = family.parents.find((p) => cleanPhone(p.whatsapp) === mine);
      if (twin) e["parent.whatsapp"] = `That's ${twin.call_name}'s number. Each parent needs their own WhatsApp.`;
    }
    return e;
  };

  const next = async () => {
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!isLast) {
      onStep(step + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    setServerError(null);
    try {
      const clean = normalise(form);
      const saved = await addMyParent({ parent: clean.parent, health: clean.health, medicines: clean.medicines });
      const added = saved.parents.find((p) => p.whatsapp === clean.parent.whatsapp);
      onDone(saved, added?.id, form.parent.call_name || form.parent.name);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const Step = [StepParent, StepHealth, StepMedicines][step];

  return (
    <section className="card family-card add-parent">
      <ol className="add-steps" aria-label="Steps">
        {ADD_STEPS.map((s, i) => (
          <li key={s.title} className={i === step ? "on" : i < step ? "done" : ""}>
            <span>{i < step ? <Check size={13} /> : i + 1}</span> {i === 0 ? "Parent" : s.title}
          </li>
        ))}
      </ol>
      <Step form={form} update={update} errors={errors} />
      {serverError && <div className="notice error" style={{ marginTop: 16 }} role="alert">{serverError}</div>}
      <footer className="add-foot">
        <button type="button" className="btn btn-ghost" onClick={() => (step === 0 ? onCancel() : onStep(step - 1))} disabled={saving}>
          <ArrowLeft size={18} /> {step === 0 ? "Cancel" : "Back"}
        </button>
        <button type="button" className="btn btn-primary" onClick={next} disabled={saving}>
          {saving ? (
            <><Loader2 size={18} className="spin" /> Saving…</>
          ) : isLast ? (
            <>Add {form.parent.call_name.trim() || "parent"} <Check size={18} /></>
          ) : (
            <>Continue <ArrowRight size={18} /></>
          )}
        </button>
      </footer>
    </section>
  );
}
