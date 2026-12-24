import { forStudents, hostOf, inOrder, isDuty } from "./duty";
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
    ...base, source, title: s.name, scheduleId: s.id, blocks: inOrder(s.blocks),
  });

  const change = data.changes[iso];
  if (change) return { ...base, source: "change", title: change.from, blocks: inOrder(change.blocks) };
  if (iso in data.daysOff) return { ...base, source: "off", off: true, title: data.daysOff[iso] || "Day off", blocks: [] };
  const swap = find(data.swaps[iso]);
  if (swap) return made(swap, "swap");
  const rot = letter && find(data.rotation.plans[letter]);
  if (rot) return made(rot, "rotation");
  const wk = find(day.plan);
  if (wk) return made(wk, "week");
  return { ...base, source: "none", title: "", blocks: [] };
}

/** The same day without anything that's for the teacher only. */
export const studentPlan = (p: DayPlan): DayPlan => ({ ...p, blocks: forStudents(p.blocks) });

export interface Moment {
  now: Block[]; // the classes running, soonest to end first. A duty only when no class is on
  duties: Block[]; // what's going on during them
  next: Block | null;
  phase: "before" | "class" | "between" | "after" | "none";
}

export function momentAt(blocks: Block[], m: number): Moment {
  if (!blocks.length) return { now: [], duties: [], next: null, phase: "none" };
  const running = blocks.filter((b) => b.start <= m && m < b.end).sort((a, b) => a.end - b.end || b.start - a.start);
  const classes = running.filter((b) => !isDuty(b, blocks));
  const now = classes.length ? classes : running;
  const duties = running.filter((b) => !now.includes(b));
  // A duty that starts in the middle of a class isn't what comes next.
  const next = inOrder(blocks).find((b) => b.start > m && !startsInside(b, blocks)) ?? null;
  const phase = now.length ? "class" : !next ? "after" : blocks.some((b) => b.end <= m) ? "between" : "before";
  return { now, duties, next, phase };
}

export function startsInside(b: Block, day: Block[]): boolean {
  const host = hostOf(b, day);
  return !!host && b.start >= host.start && b.start < host.end;
}
