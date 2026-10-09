"use client";

import { ChevronDown, Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { registerControl } from "@/components/ui/Field";
import { formatHHMM } from "@/lib/countries";

export const MORNING_PRESETS = ["07:00", "08:00", "09:00", "10:00"];
export const EVENING_PRESETS = ["18:00", "19:00", "20:00", "21:00"];

interface TimePickerProps {
  /** "HH:MM", 24-hour (what the API stores). */
  value: string;
  onChange: (hhmm: string) => void;
  /** Quick choices shown at the top, e.g. ["08:00", "09:00"]. */
  presets?: string[];
  invalid?: boolean;
  /** Compact trigger, for lists like medicine times. */
  compact?: boolean;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
}

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, "0");

function split(hhmm: string): { h12: number; m: number; pm: boolean } {
  const [h, m] = /^\d{2}:\d{2}/.test(hhmm) ? hhmm.split(":").map(Number) : [9, 0];
  return { h12: h % 12 === 0 ? 12 : h % 12, m, pm: h >= 12 };
}
const join = (h12: number, m: number, pm: boolean) => `${pad((h12 % 12) + (pm ? 12 : 0))}:${pad(m)}`;

/** Friendly time picker: 12-hour with AM/PM, big buttons, quick presets. Stores "HH:MM" (24-hour). */
export function TimePicker({ value, onChange, presets, invalid, compact, ...aria }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = () => {
    if (!open && root.current) {
      // Not enough room below the box (and more above)? Open upwards. Phones use a bottom sheet instead.
      const r = root.current.getBoundingClientRect();
      setUp(window.innerHeight - r.bottom < 470 && r.top > window.innerHeight - r.bottom);
    }
    setOpen((o) => !o);
  };
  const { h12, m, pm } = split(value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`tp ${compact ? "tp-compact" : ""}`} ref={root}>
      <button
        type="button"
        className={`input tp-trigger ${invalid ? "has-err" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        {...aria}
      >
        <Clock size={16} aria-hidden />
        <span>{value ? formatHHMM(value) : "Choose time"}</span>
        <ChevronDown size={14} aria-hidden className="tp-chev" />
      </button>

      {open && <div className="tp-backdrop" aria-hidden onClick={() => setOpen(false)} />}
      {open && (
        <div className={`tp-pop ${up ? "tp-up" : ""}`} role="dialog" aria-label="Choose a time">
          {/* Big time + AM/PM first, so the meaning of the hour is clear before picking it */}
          <div className="tp-head">
            <div className="tp-now">{formatHHMM(join(h12, m, pm))}</div>
            <div className="seg" role="group" aria-label="AM or PM">
              <button type="button" className={!pm ? "on" : ""} aria-pressed={!pm} onClick={() => onChange(join(h12, m, false))}>
                AM
              </button>
              <button type="button" className={pm ? "on" : ""} aria-pressed={pm} onClick={() => onChange(join(h12, m, true))}>
                PM
              </button>
            </div>
          </div>

          {presets && presets.length > 0 && (
            <div className="tp-row">
              <span className="tp-label">Quick</span>
              <div className="tp-presets">
                {presets.map((p) => (
                  <button
                    type="button"
                    key={p}
                    className={`tp-chip ${p === value ? "on" : ""}`}
                    onClick={() => {
                      onChange(p);
                      setOpen(false);
                    }}
                  >
                    {formatHHMM(p)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="tp-row">
            <span className="tp-label">Hour</span>
            <div className="tp-grid">
              {HOURS.map((h) => (
                <button
                  type="button"
                  key={h}
                  className={`tp-cell ${h === h12 ? "on" : ""}`}
                  aria-pressed={h === h12}
                  onClick={() => onChange(join(h, m, pm))}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>

          <div className="tp-row">
            <span className="tp-label">Minute</span>
            <div className="tp-grid">
              {MINUTES.map((mm) => (
                <button
                  type="button"
                  key={mm}
                  className={`tp-cell ${mm === m ? "on" : ""}`}
                  aria-pressed={mm === m}
                  onClick={() => onChange(join(h12, mm, pm))}
                >
                  :{pad(mm)}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="btn btn-primary tp-done" onClick={() => setOpen(false)}>
            Done · {formatHHMM(join(h12, m, pm))}
          </button>
        </div>
      )}
    </div>
  );
}

registerControl(TimePicker);
