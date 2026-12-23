import { addDays, isWeekend, weekday } from "./time";
import { LETTERS, type Block, type Data, type ISODate, type Rotation, type Schedule } from "./types";

export interface DayPlan {
  iso: ISODate;
  blocks: Block[];
  /** What the day is called: a schedule name, a day-off label, or "". */
  title: string;
  letter: string | null;
  off: boolean;
  source: "change" | "swap" | "off" | "rotation" | "week" | "none";
  scheduleId: string | null;
  alerts: boolean;
}

/** Letter for every school day in the rotation. */
export function rotationLetters(r: Rotation, daysOff: Record<ISODate, string>): Map<ISODate, string> {
  const out = new Map<ISODate, string>();
  if (!r.on || !r.start || !r.end || r.end < r.start) return out;
  let i = 0;
  let guard = 0;
  for (let d = r.start; d <= r.end && guard++ < 1200; d = addDays(d, 1)) {
    if (isWeekend(d)) continue;
    if (d in daysOff) {
      if (r.dayOff === "hold") i++;
      continue;
    }
    out.set(d, LETTERS[i % r.days]);
    i++;
  }
  return out;
}

export const byStart = (a: Block, b: Block) => a.start - b.start || a.end - b.end;

/** One answer to "what happens on this date", used by every screen, alert and export. */
export function planFor(data: Data, iso: ISODate, letters = rotationLetters(data.rotation, data.daysOff)): DayPlan {
  const find = (id: string | null | undefined): Schedule | undefined => data.schedules.find((s) => s.id === id);
  const day = data.week[weekday(iso)];
  const letter = letters.get(iso) ?? null;
  const base = { iso, letter, off: false, alerts: day.alerts, scheduleId: null as string | null };
  const made = (s: Schedule, source: DayPlan["source"]): DayPlan => ({
    ...base, source, title: s.name, scheduleId: s.id, blocks: [...s.blocks].sort(byStart),
  });

  const change = data.changes[iso];
  if (change) return { ...base, source: "change", title: change.from, blocks: [...change.blocks].sort(byStart) };
  if (iso in data.daysOff) return { ...base, source: "off", off: true, title: data.daysOff[iso] || "Day off", blocks: [] };
  const swap = find(data.swaps[iso]);
  if (swap) return made(swap, "swap");
  const rot = letter && find(data.rotation.plans[letter]);
  if (rot) return made(rot, "rotation");
  const wk = find(day.plan);
  if (wk) return made(wk, "week");
  return { ...base, source: "none", title: "", blocks: [] };
}

export interface Moment {
  now: Block[]; // everything running, soonest to end first
  next: Block | null;
  phase: "before" | "class" | "between" | "after" | "none";
}

export function momentAt(blocks: Block[], m: number): Moment {
  if (!blocks.length) return { now: [], next: null, phase: "none" };
  const now = blocks.filter((b) => b.start <= m && m < b.end).sort((a, b) => a.end - b.end || b.start - a.start);
  const next = [...blocks].sort(byStart).find((b) => b.start > m) ?? null;
  const phase = now.length ? "class" : !next ? "after" : blocks.some((b) => b.end <= m) ? "between" : "before";
  return { now, next, phase };
}
