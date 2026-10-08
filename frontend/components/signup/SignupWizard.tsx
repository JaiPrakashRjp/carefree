"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, HeartPulse, Loader2, Pill, User, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import { ApiError, submitSignup } from "@/lib/api";
import { canonicalZone, countryByCode, countryForZone } from "@/lib/countries";
import type { SignupForm } from "@/lib/types";
import { type Errors, normalise, validateStep } from "@/lib/validation";
import { newContact, StepContacts } from "./StepContacts";
import { StepHealth } from "./StepHealth";
import { newMedicine, StepMedicines } from "./StepMedicines";
import { StepParent } from "./StepParent";
import { StepYou } from "./StepYou";
import { SuccessView } from "./SuccessView";

const STEPS = [
  { title: "About you", sub: "So we know where to send updates and alerts.", icon: User, Component: StepYou },
  { title: "Your parent", sub: "Who we will check on every day.", icon: UserRound, Component: StepParent },
  { title: "Health", sub: "So the companion knows what to watch for.", icon: HeartPulse, Component: StepHealth },
  { title: "Medicines", sub: "A reminder at the exact time for each one.", icon: Pill, Component: StepMedicines },
  { title: "Emergency contacts", sub: "Who we alert if you can't be reached.", icon: Users, Component: StepContacts },
];

const initialForm = (): SignupForm => ({
  child: {
    name: "", relation: "", whatsapp: "", country: "India", countryCode: "IN", city: "", timezone: "Asia/Kolkata",
    summary_time: "19:00", email: "", password: "",
  },
  parent: {
    name: "", call_name: "", whatsapp: "", language: "", lives_with: "alone", address: "", checkin_time: "09:00",
    timezone: "Asia/Kolkata", countryCode: "IN",
  },
  health: { conditions: [], other_conditions: "", hospital_name: "", hospital_phone: "" },
  medicines: [newMedicine()],
  contacts: [newContact(), newContact()],
  consent: { parent_agrees: false, not_medical_advice: false },
});

export function SignupWizard() {
  const [form, setForm] = useState<SignupForm>(initialForm);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Pre-fill the child's country and time zone from the browser (after mount, to avoid a hydration mismatch).
  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const tz = detected ? canonicalZone(detected) : detected;
    const code = tz ? countryForZone(tz) : undefined;
    if (tz && code) {
      setForm((f) => ({
        ...f,
        child: { ...f.child, timezone: tz, countryCode: code, country: countryByCode(code)?.name ?? f.child.country },
      }));
    }
  }, []);

  const update = (fn: (draft: SignupForm) => SignupForm) => setForm((f) => fn(f));
  const isLast = step === STEPS.length - 1;

  const go = (to: number) => {
    setDirection(to > step ? 1 : -1);
    setErrors({});
    setServerError(null);
    setStep(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const next = async () => {
    const found = validateStep(step, form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!isLast) return go(step + 1);

    setSubmitting(true);
    setServerError(null);
    try {
      await submitSignup(normalise(form));
      setDone(true);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const { title, sub, Component } = STEPS[step];

  return (
    <main className="frame">
      <aside className="sidebar">
        <Brand variant="dark" />
        <ol className="side-steps">
          {STEPS.map((s, i) => {
            const Icon = i < step || done ? Check : s.icon;
            const state = done || i < step ? "done" : i === step ? "active" : "";
            return (
              <li key={s.title} className={`side-step ${state}`}>
                {i === step && !done && <motion.span layoutId="active-step" className="active-bg" />}
                <Icon size={18} />
                <span>{s.title}</span>
              </li>
            );
          })}
        </ol>
        <p className="side-foot">
          Your information is private and used only to care for your parent. ParentVox is not an emergency service.
        </p>
      </aside>

      <section className="wizard">
        {done ? (
          <SuccessView form={form} />
        ) : (
          <>
            <header className="wizard-head">
              <div>
                <h1>{title}</h1>
                <p>
                  Step {step + 1} of {STEPS.length} · {sub}
                </p>
              </div>
              <div className="progress" aria-hidden>
                <motion.div animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ duration: 0.4 }} />
              </div>
            </header>

            <div className="wizard-body">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -40 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                >
                  <Component form={form} update={update} errors={errors} />
                </motion.div>
              </AnimatePresence>
              {serverError && (
                <div className="notice error" style={{ marginTop: 16 }} role="alert">
                  {serverError}
                </div>
              )}
            </div>

            <footer className="wizard-foot">
              <button type="button" className="btn btn-ghost" onClick={() => go(step - 1)} disabled={step === 0 || submitting}>
                <ArrowLeft size={18} /> Back
              </button>
              <button type="button" className="btn btn-primary" onClick={next} disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={18} className="spin" /> Saving…
                  </>
                ) : isLast ? (
                  <>
                    Start ParentVox <Check size={18} />
                  </>
                ) : (
                  <>
                    Continue <ArrowRight size={18} />
                  </>
                )}
              </button>
            </footer>
          </>
        )}
      </section>
    </main>
  );
}
