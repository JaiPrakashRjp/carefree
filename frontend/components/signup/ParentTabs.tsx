import { Plus, X } from "lucide-react";
import { MAX_PARENTS, allParents, parentLabel } from "@/lib/parents";
import type { SignupForm } from "@/lib/types";

/** Tabs above the per-parent steps: one per parent, plus "Add another parent" on the "Your parent" step. */
export function ParentTabs({
  form, active, canAdd, onPick, onAdd, onRemove,
}: {
  form: SignupForm;
  active: number;
  canAdd: boolean;
  onPick: (i: number) => void;
  onAdd: () => void;
  onRemove: (i: number) => void;
}) {
  const parents = allParents(form);
  return (
    <div className="ptabs" role="tablist" aria-label="Parents">
      {parents.map((p, i) => {
        const label = parentLabel(p, i);
        return (
          <div key={i} className={`ptab ${i === active ? "on" : ""}`}>
            <button type="button" role="tab" aria-selected={i === active} className="ptab-pick" onClick={() => onPick(i)}>
              <span className="ptab-avatar">{label.slice(0, 1).toUpperCase()}</span>
              {label}
            </button>
            {i > 0 && canAdd && (
              <button type="button" className="ptab-x" onClick={() => onRemove(i)} aria-label={`Remove ${label}`} title={`Remove ${label}`}>
                <X size={14} />
              </button>
            )}
          </div>
        );
      })}
      {canAdd && parents.length < MAX_PARENTS && (
        <button type="button" className="ptab ptab-add" onClick={onAdd}>
          <Plus size={16} /> Add another parent
        </button>
      )}
    </div>
  );
}
