"use client";

import type { CountryCode } from "libphonenumber-js";
import { ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { COMMON_COUNTRIES, type Country, countryByCode, searchCountries } from "@/lib/countries";

interface CountryPickerProps {
  value: string;
  onChange: (code: CountryCode) => void;
  /** "dial": compact 🇮🇳 +91 button inside a phone box. "name": full-width 🇮🇳 India field. */
  variant: "dial" | "name";
  id?: string;
  "aria-describedby"?: string;
}

/** Flag image (emoji flags don't show on Windows, so we use small SVGs from public/flags). */
function Flag({ code }: { code: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="cp-flag-img" src={`/flags/${code}.svg`} alt="" width={21} height={14} loading="lazy" />;
}

/** Country picker with search by name ("united"), code ("uk", "uae") or dialling code ("+44"). */
export function CountryPicker({ value, onChange, variant, ...aria }: CountryPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const selected = countryByCode(value);

  const results: Country[] = useMemo(() => {
    if (query.trim()) return searchCountries(query);
    const common = COMMON_COUNTRIES.map(countryByCode).filter((c): c is Country => c !== undefined);
    return [...common, ...searchCountries("").filter((c) => !COMMON_COUNTRIES.includes(c.code))];
  }, [query]);

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => search.current?.focus());
    }
  }, [open]);

  // Keep the highlighted row visible while using the arrow keys.
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (c: Country) => {
    onChange(c.code);
    setOpen(false);
  };

  return (
    <div className={`cp cp-${variant}`} ref={root}>
      <button
        type="button"
        className={variant === "name" ? "select cp-trigger" : "cp-trigger cp-dial"}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={variant === "dial" ? `Country code: ${selected?.name ?? value} +${selected?.dial ?? ""}` : undefined}
        onClick={() => setOpen((o) => !o)}
        {...aria}
      >
        {variant === "dial" ? (
          <>
            <Flag code={value} /> +{selected?.dial}
          </>
        ) : (
          <span className="cp-name">
            <Flag code={value} /> {selected?.name ?? "Choose country"}
          </span>
        )}
        <ChevronDown size={14} aria-hidden />
      </button>

      {open && (
        <div className="cp-pop">
          <div className="cp-search">
            <Search size={15} aria-hidden />
            <input
              ref={search}
              value={query}
              placeholder="Search country, code or +44"
              aria-label="Search countries"
              aria-controls={listId}
              aria-activedescendant={results[active] ? `${listId}-${results[active].code}` : undefined}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); if (results[active]) choose(results[active]); }
                else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
              }}
            />
          </div>
          <ul className="cp-list" role="listbox" id={listId} ref={list}>
            {results.length === 0 && <li className="cp-empty">No country found</li>}
            {results.map((c, i) => (
              <li
                key={c.code}
                id={`${listId}-${c.code}`}
                data-index={i}
                role="option"
                aria-selected={c.code === value}
                className={`cp-item ${i === active ? "active" : ""} ${c.code === value ? "on" : ""}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c)}
              >
                <Flag code={c.code} />
                <span className="cp-cname">{c.name}</span>
                <span className="cp-code">
                  {c.code} · +{c.dial}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
