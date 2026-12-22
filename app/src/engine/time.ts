import type { ISODate, Minutes } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** "08:05" -> 485. Returns null for anything that is not a time. */
export function parseTime(s: string): Minutes | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(s);
  if (!m) return null;
  const v = +m[1] * 60 + +m[2];
  return +m[2] < 60 && v >= 0 && v < 1440 ? v : null;
}

/** 485 -> "08:05", for <input type="time"> */
export const inputTime = (m: Minutes) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;

export function formatTime(m: Minutes, h24 = false, suffix = true): string {
  const h = Math.floor(m / 60) % 24;
  const mm = pad(Math.floor(m % 60));
  if (h24) return `${h}:${mm}`;
  return `${h % 12 || 12}:${mm}${suffix ? (h < 12 ? " AM" : " PM") : ""}`;
}

export function formatRange(a: Minutes, b: Minutes, h24 = false): string {
  const sameHalf = a < 720 === b < 720;
  return `${formatTime(a, h24, !sameHalf)} – ${formatTime(b, h24)}`;
}

export function formatDuration(mins: number): string {
  const m = Math.round(mins);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} hr ${m % 60} min` : `${h} hr`;
}

export const isoOf = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Local midnight. Never `new Date(iso)`, which would parse as UTC. */
export function dateOf(iso: ISODate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: ISODate, n: number): ISODate {
  const d = dateOf(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

export const weekday = (iso: ISODate) => dateOf(iso).getDay();
export const isWeekend = (iso: ISODate) => weekday(iso) % 6 === 0;

/** Minutes (with fraction) since midnight on the wall clock, correct on daylight-saving days too. */
export const minutesNow = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;

/** The instant a wall-clock minute happens on a date. */
export function instant(iso: ISODate, m: Minutes): Date {
  const d = dateOf(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60);
}

export const dayName = (iso: ISODate, style: "long" | "short" = "long") =>
  dateOf(iso).toLocaleDateString(undefined, { weekday: style });
export const longDate = (iso: ISODate) =>
  dateOf(iso).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
