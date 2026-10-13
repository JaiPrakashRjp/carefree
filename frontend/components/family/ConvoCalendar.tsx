"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ConversationDay } from "@/lib/adminApi";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** "2026-10-12" → the day before, as YYYY-MM-DD. */
function dayBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(y, m - 1, d - 1);
  return iso(t.getFullYear(), t.getMonth(), t.getDate());
}

/**
 * Month calendar for the conversation history: days that have messages are highlighted (with how many),
 * tap one to see only that day. "All" shows everything. `today` is the parent's date (YYYY-MM-DD).
 */
export function ConvoCalendar({
  days, selected, onSelect, today,
}: { days: ConversationDay[]; selected: string; onSelect: (day: string) => void; today: string }) {
  const counts = useMemo(() => new Map(days.map((d) => [d.day.slice(0, 10), d.count])), [days]);
  const yesterday = dayBefore(today);
  const start = selected || today;
  const [month, setMonth] = useState(() => ({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 }));

  // Jump to the selected day's month when it changes from outside (e.g. the "Today" button).
  useEffect(() => {
    if (selected) setMonth({ y: Number(selected.slice(0, 4)), m: Number(selected.slice(5, 7)) - 1 });
  }, [selected]);

  const first = new Date(month.y, month.m, 1);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const inMonth = new Date(month.y, month.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: inMonth }, (_, i) => i + 1)];

  const oldest = days.length ? days[days.length - 1].day.slice(0, 7) : today.slice(0, 7);
  const thisMonth = `${month.y}-${pad(month.m + 1)}`;
  const canPrev = thisMonth > oldest;
  const canNext = thisMonth < today.slice(0, 7);
  const shift = (by: number) => setMonth(({ y, m }) => ({ y: m + by < 0 ? y - 1 : m + by > 11 ? y + 1 : y, m: (m + by + 12) % 12 }));
  const title = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="cal">
      <div className="cal-quick">
        {[
          ["", "All"],
          [today, "Today"],
          [yesterday, "Yesterday"],
        ].map(([day, label]) => (
          <button
            key={label}
            type="button"
            className={`cal-chip ${selected === day ? "on" : ""}`}
            disabled={!!day && !counts.has(day)}
            onClick={() => onSelect(day)}
          >
            {label}
            {day && counts.has(day) && <small>{counts.get(day)}</small>}
          </button>
        ))}
      </div>

      <div className="cal-head">
        <button type="button" className="icon-btn" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month">
          <ChevronLeft size={16} />
        </button>
        <strong>{title}</strong>
        <button type="button" className="icon-btn" onClick={() => shift(1)} disabled={!canNext} aria-label="Next month">
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="cal-grid" role="grid" aria-label={`Messages in ${title}`}>
        {WEEKDAYS.map((w) => <span key={w} className="cal-wd">{w}</span>)}
        {cells.map((d, i) => {
          if (d === null) return <span key={`e${i}`} />;
          const day = iso(month.y, month.m, d);
          const n = counts.get(day);
          return (
            <button
              key={day}
              type="button"
              className={`cal-day ${n ? "has" : ""} ${day === selected ? "on" : ""} ${day === today ? "today" : ""}`}
              disabled={!n}
              onClick={() => onSelect(day)}
              aria-label={`${day}${n ? `, ${n} messages` : ", no messages"}`}
              aria-pressed={day === selected}
            >
              {d}
              {n ? <small>{n}</small> : null}
            </button>
          );
        })}
      </div>
      <p className="cal-note">Highlighted days have messages.</p>
    </div>
  );
}
