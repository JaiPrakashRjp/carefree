import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { uid } from "@/lib/id";
import { PHONE_HINT } from "@/lib/constants";
import type { ContactForm } from "@/lib/types";
import type { StepProps } from "./stepProps";

export const MAX_CONTACTS = 5;

export const newContact = (): ContactForm => ({
  key: uid(),
  name: "",
  phone: "",
  relation: "",
  near_parent: false,
});

export function StepContacts({ form, update, errors }: StepProps) {
  const patch = (key: string, changes: Partial<ContactForm>) =>
    update((f) => ({ ...f, contacts: f.contacts.map((c) => (c.key === key ? { ...c, ...changes } : c)) }));
  const remove = (key: string) => update((f) => ({ ...f, contacts: f.contacts.filter((c) => c.key !== key) }));
  const add = () => update((f) => ({ ...f, contacts: [...f.contacts, newContact()] }));
  const setConsent = (key: "parent_agrees" | "not_medical_advice", v: boolean) =>
    update((f) => ({ ...f, consent: { ...f.consent, [key]: v } }));

  return (
    <div className="list">
      <div className="notice sage">
        If you don&apos;t respond to an urgent alert within 10 minutes, we alert these people <strong>in this order</strong>.
        Add at least one person who lives <strong>near your parent</strong>.
      </div>
      {errors["contacts"] && <div className="notice error">{errors["contacts"]}</div>}

      <AnimatePresence initial={false}>
        {form.contacts.map((c, i) => (
          <motion.div
            key={c.key}
            layout
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -30, height: 0 }}
            transition={{ duration: 0.25 }}
            className="row-card"
          >
            <div className="row-top">
              <Field label={`Contact ${i + 1}: name`} error={errors[`contacts.${i}.name`]}>
                <Input value={c.name} onChange={(e) => patch(c.key, { name: e.target.value })} placeholder="Priya (sister)" invalid={!!errors[`contacts.${i}.name`]} />
              </Field>
              {form.contacts.length > 2 && (
                <button type="button" className="icon-btn" onClick={() => remove(c.key)} aria-label="Remove contact">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <div className="grid-2">
              <Field label="WhatsApp / phone" error={errors[`contacts.${i}.phone`]} hint={PHONE_HINT}>
                <PhoneInput value={c.phone} onChange={(v) => patch(c.key, { phone: v })} placeholder="98111 11111" invalid={!!errors[`contacts.${i}.phone`]} />
              </Field>
              <Field label="Relation (optional)">
                <Input value={c.relation} onChange={(e) => patch(c.key, { relation: e.target.value })} placeholder="Sister, neighbour…" />
              </Field>
            </div>
            <label className="toggle">
              <input type="checkbox" checked={c.near_parent} onChange={(e) => patch(c.key, { near_parent: e.target.checked })} />
              Lives near my parent (can reach them quickly)
            </label>
          </motion.div>
        ))}
      </AnimatePresence>

      {form.contacts.length < MAX_CONTACTS && (
        <button type="button" className="add-btn" onClick={add}>
          <Plus size={18} /> Add another contact
        </button>
      )}

      <div className="consent card">
        <label className="toggle">
          <input type="checkbox" checked={form.consent.parent_agrees} onChange={(e) => setConsent("parent_agrees", e.target.checked)} />
          <span>
            My parent knows about ParentVox and agrees to receive daily WhatsApp messages.
            {errors["consent.parent_agrees"] && <span className="err"> (required)</span>}
          </span>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={form.consent.not_medical_advice} onChange={(e) => setConsent("not_medical_advice", e.target.checked)} />
          <span>
            I understand ParentVox is <strong>not</strong> a medical or emergency service. In an emergency, call 112.
            {errors["consent.not_medical_advice"] && <span className="err"> (required)</span>}
          </span>
        </label>
      </div>
    </div>
  );
}
