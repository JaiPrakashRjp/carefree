import { MedicineEditor } from "@/components/family/MedicineEditor";
import type { StepProps } from "./stepProps";

export { newMedicine } from "@/components/family/MedicineEditor";

export function StepMedicines({ form, update, errors }: StepProps) {
  const who = form.parent.call_name || "your parent";
  return (
    <div className="list">
      <div className="notice sage">
        <span>
          Add every regular medicine with the <strong>exact time</strong> {who} takes it ({who}&apos;s time). We send a
          reminder at each time; if it isn&apos;t marked as taken we remind twice more, 10 minutes apart, then alert you. Mark it{" "}
          <strong>critical</strong> if it&apos;s important (e.g. BP, sugar, heart), so the alert says so.
        </span>
      </div>
      <MedicineEditor
        medicines={form.medicines}
        onChange={(medicines) => update((f) => ({ ...f, medicines }))}
        parentTz={form.parent.timezone}
        childTz={form.child.timezone}
        parentName={form.parent.call_name}
        errors={errors}
      />
    </div>
  );
}
