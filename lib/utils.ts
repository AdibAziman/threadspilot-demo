import clsx, { type ClassValue } from "clsx";

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

export const uid = () => Math.random().toString(36).slice(2, 10);

export const TZ = "Asia/Kuala_Lumpur";

/** Deterministic pseudo-random generator so dummy data never changes between reloads. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function fmtDate(iso: string, tz = TZ) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: tz,
  });
}

export function fmtTime(iso: string, tz = TZ) {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  });
}

export function fmtDateTime(iso: string, tz = TZ) {
  return `${fmtDate(iso, tz)} · ${fmtTime(iso, tz)}`;
}

export function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 1) return "just now";
  if (Math.abs(mins) < 60) return mins > 0 ? `${mins}m ago` : `in ${-mins}m`;
  const hrs = Math.round(mins / 60);
  if (Math.abs(hrs) < 24) return hrs > 0 ? `${hrs}h ago` : `in ${-hrs}h`;
  const days = Math.round(hrs / 24);
  return days > 0 ? `${days}d ago` : `in ${-days}d`;
}

export function countdown(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "due now";
  const mins = Math.floor(diff / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/**
 * The Workspace tab's Timezone setting decides what zone a stored timestamp is
 * read in. The helpers below resolve wall-clock time in that zone instead of
 * the browser's, because every slot, scheduled post and expiry date is printed
 * in it. They all fall back to TZ so a payload saved before the setting
 * existed still renders its times.
 */

type Wall = { year: string; month: string; day: string; hour: string; minute: string };

/** The wall-clock parts of an instant in a zone. */
function wallAt(instant: Date, tz: string): Wall {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
  };
}

/** Whole minutes the zone is ahead of UTC at that instant (Kuala Lumpur: +480). */
function zoneOffset(instant: number, tz: string) {
  const wall = wallAt(new Date(instant), tz);
  const asUtc = Date.UTC(+wall.year, +wall.month - 1, +wall.day, +wall.hour % 24, +wall.minute);
  return (asUtc - Math.floor(instant / 60000) * 60000) / 60000;
}

/** The calendar date (YYYY-MM-DD) an instant falls on in `tz`. */
export function dayKey(iso: string, tz = TZ) {
  const wall = wallAt(new Date(iso), tz || TZ);
  return `${wall.year}-${wall.month}-${wall.day}`;
}

/** The calendar date a Date object names, as the calendar grids key their cells. */
export function dateKey(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight for a YYYY-MM-DD key, so a grid cell can be rebuilt from it. */
export function dateFromKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** The wall-clock "HH:mm" of an instant in `tz`. */
export function wallTime(iso: string, tz = TZ) {
  const wall = wallAt(new Date(iso), tz || TZ);
  return `${wall.hour}:${wall.minute}`;
}

/** A datetime-local value for an instant, read as wall time in `tz`. */
export function localInputValue(date: Date, tz = TZ) {
  const wall = wallAt(date, tz || TZ);
  return `${wall.year}-${wall.month}-${wall.day}T${wall.hour}:${wall.minute}`;
}

/**
 * Parse a datetime-local input value as wall time in `tz`.
 *
 * The browser hands back "" when the field is cleared, and "" parses to an
 * Invalid Date whose toISOString() throws, so every scheduling input has to go
 * through here before it touches a Date.
 */
export function parseLocalInput(value: string, tz = TZ): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const z = tz || TZ;
  // The offset is measured at the instant being solved for, so one correction
  // pass settles a DST boundary the first guess stepped over.
  let at = wall - zoneOffset(wall, z) * 60000;
  const settled = wall - zoneOffset(at, z) * 60000;
  if (settled !== at) at = settled;
  return new Date(at);
}

/**
 * The next instant at `time` (HH:mm wall clock in `tz`) on one of `days`.
 * `days` is the JS weekday list the slot repeats on (0 = Sunday).
 */
export function nextDateAtTime(time: string, days: number[], tz = TZ) {
  const z = tz || TZ;
  const [h, m] = time.split(":").map(Number);
  const clock = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const keyOf = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  const now = Date.now();
  const [y, mo, d] = dayKey(new Date(now).toISOString(), z).split("-").map(Number);
  const base = Date.UTC(y, mo - 1, d);
  for (let i = 0; i < 14; i++) {
    const day = new Date(base + i * 86400000);
    const at = parseLocalInput(`${keyOf(day)}T${clock}`, z);
    if (at && days.includes(day.getUTCDay()) && at.getTime() > now) return at;
  }
  const fallback = parseLocalInput(`${keyOf(new Date(base + 86400000))}T${clock}`, z);
  return fallback ?? new Date(now + 86400000);
}

export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"];

export function charBudget(text: string) {
  const used = new TextEncoder().encode(text).length;
  return { used, limit: 500, left: 500 - used, over: used > 500 };
}

/** One decimal for +3.1, none for -100, so a whole number never reads -100.0. */
export function trimNumber(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/**
 * The move between two counts, as a percentage.
 *
 * Returns undefined when there is no prior count to measure against, and when
 * the change rounds away to nothing. A chip is a claim that something moved,
 * so a tile with no base and a flat tile both print none instead of inventing
 * one.
 */
export function pctDelta(current: number, previous: number) {
  if (previous <= 0) return undefined;
  const rounded = Math.round(((current - previous) / previous) * 1000) / 10;
  if (rounded === 0) return undefined;
  return `${rounded > 0 ? "+" : ""}${trimNumber(rounded)}%`;
}
