// Every country with its flag, dialling code and time zones, plus helpers to show one time in two time zones.

import { getCountriesForTimezone, getTimezone, getTimezonesForCountry } from "countries-and-timezones";
import { type CountryCode, getCountries, getCountryCallingCode, parsePhoneNumberFromString } from "libphonenumber-js";

export interface Country {
  code: CountryCode; // ISO, e.g. "IN"
  name: string; // "India"
  dial: string; // "91"
  flag: string; // 🇮🇳
}

/** Shown first in the picker: where most families and parents are. */
export const COMMON_COUNTRIES: CountryCode[] = ["IN", "US", "GB", "AE", "CA", "AU", "SG", "SA", "QA", "KW", "OM", "NZ", "DE"];

const flagOf = (code: string) => String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

let cache: Country[] | null = null;
export function allCountries(): Country[] {
  if (cache) return cache;
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  cache = getCountries()
    .map((code) => ({ code, name: names.of(code) ?? code, dial: getCountryCallingCode(code), flag: flagOf(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return cache;
}

export const countryByCode = (code: string) => allCountries().find((c) => c.code === code);

/** Names people actually type that differ from the official name or ISO code. */
const ALIASES: Partial<Record<CountryCode, string[]>> = {
  GB: ["uk", "england", "britain", "great britain", "scotland", "wales"],
  US: ["usa", "america", "united states of america"],
  AE: ["uae", "emirates", "dubai", "abu dhabi"],
  SA: ["ksa", "saudi"],
  KR: ["korea", "south korea"],
  NL: ["holland"],
  CZ: ["czech republic"],
  RU: ["russia"],
  LK: ["ceylon"],
  MM: ["burma"],
  HK: ["hong kong"],
};

/**
 * Find countries by name ("india", "united"), code ("uk", "us", "uae", "in") or dialling code ("+44", "91").
 * Best matches first: exact code / nickname / dialling code, then names starting with the text, then names containing it.
 */
export function searchCountries(query: string): Country[] {
  const q = query.trim().toLowerCase().replace(/^\+/, "");
  if (!q) return allCountries();
  const scored: { c: Country; score: number }[] = [];
  for (const c of allCountries()) {
    const name = c.name.toLowerCase();
    const aliases = ALIASES[c.code] ?? [];
    let score = 0;
    if (c.code.toLowerCase() === q || aliases.includes(q)) score = 100;
    else if (/^\d+$/.test(q) && c.dial === q) score = 90;
    else if (name.startsWith(q) || aliases.some((a) => a.startsWith(q))) score = 70;
    else if (name.split(/[\s,()-]+/).some((w) => w.startsWith(q))) score = 60;
    else if (name.includes(q) || aliases.some((a) => a.includes(q))) score = 40;
    else if (/^\d+$/.test(q) && c.dial.startsWith(q)) score = 30;
    // Within the same kind of match, well-known countries come first (+44 → UK before Jersey, +1 → USA first).
    const common = COMMON_COUNTRIES.indexOf(c.code);
    if (score) scored.push({ c, score: score + (common >= 0 ? (COMMON_COUNTRIES.length - common) * 0.5 : 0) });
  }
  return scored.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name)).map((s) => s.c);
}

/** Split a stored E.164 number back into country + national digits (for editing). */
export function splitPhone(e164: string, fallback: CountryCode): { country: CountryCode; national: string } {
  const parsed = e164 ? parsePhoneNumberFromString(e164) : undefined;
  if (parsed?.country) return { country: parsed.country, national: parsed.nationalNumber };
  return { country: fallback, national: e164.replace(/^\+\d*/, "") };
}

// ── time zones ─────────────────────────────────────────────────

export interface Zone {
  id: string; // IANA, e.g. "America/New_York"
  label: string; // "New York (UTC−04:00)"
}

/** UTC offset of a time zone at a moment, in minutes (DST-aware). */
function offsetMinutes(tz: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second")) - at.getTime()) / 60000;
}

function offsetLabel(tz: string): string {
  const m = Math.round(offsetMinutes(tz, new Date()));
  const sign = m >= 0 ? "+" : "−";
  const abs = Math.abs(m);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

const city = (tz: string) => tz.split("/").pop()!.replace(/_/g, " ");

/** Big countries list dozens of zones; these are the ones people recognise, with friendly names. */
const MAIN_ZONES: Record<string, Record<string, string>> = {
  US: {
    "America/New_York": "Eastern", "America/Chicago": "Central", "America/Denver": "Mountain",
    "America/Phoenix": "Arizona", "America/Los_Angeles": "Pacific", "America/Anchorage": "Alaska",
    "Pacific/Honolulu": "Hawaii",
  },
  CA: {
    "America/St_Johns": "Newfoundland", "America/Halifax": "Atlantic", "America/Toronto": "Eastern",
    "America/Winnipeg": "Central", "America/Regina": "Saskatchewan", "America/Edmonton": "Mountain",
    "America/Vancouver": "Pacific",
  },
  AU: {
    "Australia/Sydney": "Sydney / Melbourne", "Australia/Brisbane": "Brisbane", "Australia/Adelaide": "Adelaide",
    "Australia/Darwin": "Darwin", "Australia/Perth": "Perth", "Australia/Hobart": "Hobart",
  },
};

/** Time zones of a country: the main ones first (US → Eastern, Central, Mountain, Pacific…), then the rest. */
export function zonesForCountry(code: string): Zone[] {
  const now = new Date();
  const main = MAIN_ZONES[code] ?? {};
  const all: string[] = getTimezonesForCountry(code as CountryCode, { deprecated: false })?.map((z) => z.name) ?? [];
  const byOffset = (a: string, b: string) => offsetMinutes(b, now) - offsetMinutes(a, now) || a.localeCompare(b);
  const preferred = Object.keys(main).filter((id) => all.includes(id));
  const rest = all.filter((id) => !(id in main)).sort(byOffset);
  return [...preferred, ...rest].map((id) => ({
    id,
    label: main[id] ? `${main[id]} – ${city(id)} (${offsetLabel(id)})` : `${city(id)} (${offsetLabel(id)})`,
  }));
}

/** Current name for a time zone ("Asia/Calcutta" → "Asia/Kolkata"); browsers sometimes report old names. */
export function canonicalZone(tz: string): string {
  return getTimezone(tz)?.aliasOf ?? tz;
}

/** The country a browser time zone belongs to (to pre-select the picker). */
export function countryForZone(tz: string): CountryCode | undefined {
  return getCountriesForTimezone(tz)?.[0]?.id as CountryCode | undefined;
}

export const zoneLabel = (tz: string) => `${city(tz)} (${offsetLabel(tz)})`;

// ── one time, two time zones ───────────────────────────────────

/** "09:00" → "9:00 AM" */
export function formatHHMM(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/**
 * The same moment in another time zone, e.g. 09:00 in Asia/Kolkata → "11:30 PM (previous day)" in America/New_York.
 * Uses today's date, so daylight saving is handled.
 */
export function convertTime(hhmm: string, fromTz: string, toTz: string): string {
  if (!/^\d{2}:\d{2}$/.test(hhmm) || !fromTz || !toTz) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: fromTz }).format(new Date()); // YYYY-MM-DD
  const [y, mo, d] = today.split("-").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, m);
  const instant = new Date(guess - offsetMinutes(fromTz, new Date(guess)) * 60000);
  const time = instant.toLocaleTimeString("en-US", { timeZone: toTz, hour: "numeric", minute: "2-digit" });
  const dayThere = new Intl.DateTimeFormat("en-CA", { timeZone: toTz }).format(instant);
  const shift = Math.round((Date.parse(dayThere) - Date.parse(today)) / 86400000);
  return shift === 0 ? time : `${time} (${shift > 0 ? "next day" : "previous day"})`;
}
