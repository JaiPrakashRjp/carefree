import { Clock } from "lucide-react";
import { convertTime, formatHHMM, zoneLabel } from "@/lib/countries";

interface TimePairProps {
  hhmm: string; // in the parent's time zone
  parentTz: string;
  childTz: string;
  parentName?: string;
  compact?: boolean;
}

/** "9:00 AM for Amma (Kolkata) = 11:30 PM previous day for you (New York)". Hidden when both zones match. */
export function TimePair({ hhmm, parentTz, childTz, parentName, compact }: TimePairProps) {
  if (!hhmm || !parentTz || !childTz || parentTz === childTz) return null;
  const who = parentName?.trim() || "your parent";
  if (compact) {
    return <span className="time-pair">= <strong>{convertTime(hhmm, parentTz, childTz)}</strong> for you</span>;
  }
  return (
    <div className="time-pair">
      <Clock size={14} />
      <span>
        <strong>{formatHHMM(hhmm)}</strong> for {who} ({zoneLabel(parentTz)})
      </span>
      <span>=</span>
      <span>
        <strong>{convertTime(hhmm, parentTz, childTz)}</strong> for you ({zoneLabel(childTz)})
      </span>
    </div>
  );
}
