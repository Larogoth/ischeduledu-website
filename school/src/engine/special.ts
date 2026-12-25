import { formatDuration } from "../../../app/src/engine/time";
import { runFrom } from "./solve";
import { review } from "./review";
import { uid, type Bell, type School, type Slot, type SpecialDay } from "./types";

// Delays, early release and assemblies. Every bell schedule is made to fit the time that's left, and the
// classes stay where they are.

export const newSpecial = (name: string, more: Partial<SpecialDay> = {}): SpecialDay => ({ id: uid(), name, late: 0, early: 0, event: null, skip: [], set: {}, ...more });

/** Whole minutes in proportion. Spare ones go to the earliest. */
function share(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const out = weights.map((w) => Math.floor((total * w) / sum));
  let spare = total - out.reduce((a, b) => a + b, 0);
  for (let i = 0; spare > 0 && out.length; i = (i + 1) % out.length, spare--) out[i]++;
  return out;
}

/** Fills one stretch of the day. Lunch keeps its length, the rest shrinks alike. Null when there's no room. */
function fill(slots: Slot[], gaps: number[], from: number, to: number): { slots: Slot[]; scale: number } | null {
  if (!slots.length) return { slots: [], scale: 1 };
  const between = gaps.slice(1).reduce((a, b) => a + b, 0);
  const lunch = slots.filter((x) => x.kind === "lunch").reduce((n, x) => n + x.end - x.start, 0);
  const rest = slots.filter((x) => x.kind !== "lunch");
  const usual = rest.reduce((n, x) => n + x.end - x.start, 0);
  const room = to - from - between - lunch;
  if (room < rest.length * 5) return null;
  const lengths = share(room, rest.map((x) => x.end - x.start));
  let at = from, n = 0;
  return {
    scale: usual ? room / usual : 1,
    slots: slots.map((x, i) => {
      at += i ? gaps[i] : 0;
      const start = at;
      at += x.kind === "lunch" ? x.end - x.start : lengths[n++];
      return { ...x, start, end: at };
    }),
  };
}

/** One bell schedule on a special day, or why it can't be done. */
export function squeeze(bell: Bell, day: SpecialDay): { slots: Slot[]; error: string } {
  const keep = bell.slots.filter((x) => !day.skip.includes(x.id));
  if (!keep.length) return { slots: [], error: "Every period is left out." };
  const from = bell.slots[0].start + day.late, to = bell.slots[bell.slots.length - 1].end - day.early;
  const gaps = keep.map((x) => { const i = bell.slots.indexOf(x); return i ? Math.max(0, Math.min(15, x.start - bell.slots[i - 1].end)) : 0; });
  let slots: Slot[] | null = null;
  if (!day.late && !day.early && !day.event && !day.skip.length) slots = keep;
  else if (!day.event || day.event.end <= from || day.event.start >= to) slots = fill(keep, gaps, from, to)?.slots ?? null;
  else {
    // The event cuts the day in two. Try it after each period and keep the way that treats classes most alike.
    let best = Infinity;
    const between = Math.max(...gaps);
    for (let i = 0; i <= keep.length; i++) {
      const a = fill(keep.slice(0, i), gaps.slice(0, i), from, day.event.start - (i ? between : 0));
      const b = fill(keep.slice(i), gaps.slice(i), day.event.end + between, to);
      if (!a || !b || (!i && day.event.start - from > 5) || (i === keep.length && to - day.event.end > 5)) continue;
      const off = i && i < keep.length ? Math.abs(a.scale - b.scale) : 0;
      if (off < best) { best = off; slots = [...a.slots, ...b.slots]; }
    }
  }
  if (!slots) return { slots: keep, error: `${formatDuration(Math.max(0, to - from))} isn't enough for ${keep.length} periods. Leave some out.` };
  return { slots: slots.map((x) => (day.set[x.id] ? { ...x, start: day.set[x.id][0], end: day.set[x.id][1] } : x)), error: "" };
}

/** Where a clock time on a normal day lands on a special one. Used for duties. */
function shifted(bell: Bell, slots: Slot[], day: SpecialDay, t: number): number {
  const marks: [number, number][] = slots.flatMap((x): [number, number][] => { const o = bell.slots.find((y) => y.id === x.id)!; return [[o.start, x.start], [o.end, x.end]]; });
  if (!marks.length || t <= marks[0][0]) return t + day.late;
  if (t >= marks[marks.length - 1][0]) return t - day.early;
  const i = marks.findIndex((m) => m[0] >= t);
  const [a, x] = marks[i - 1], [b, y] = marks[i];
  return b === a ? y : Math.round(x + ((t - a) / (b - a)) * (y - x));
}

/** The whole school on a special day. */
export function onDay(s: School, day: SpecialDay): School {
  const bells = s.bells.map((b) => ({ ...b, slots: squeeze(b, day).slots }));
  const skip = new Set(day.skip);
  const lessons = skip.size ? s.lessons.flatMap((l) => {
    if (!l.slot) return [l];
    const left = runFrom(s, l).filter((x) => !skip.has(x));
    return left.length ? [{ ...l, slot: left[0], len: left.length }] : [];
  }) : s.lessons;
  const main = s.bells[0], after = bells[0];
  const duties = s.duties.flatMap((d) => {
    if (!main) return [d];
    const start = Math.max(0, shifted(main, after.slots, day, d.start)), end = Math.min(1440, shifted(main, after.slots, day, d.end));
    return end > start ? [{ ...d, start, end }] : [];
  });
  return { ...s, bells, lessons, duties };
}

/** What only goes wrong on this day: someone who works with two sets of bells may run short of time between them. */
export function troubles(s: School, day: SpecialDay): string[] {
  const errors = s.bells.flatMap((b) => { const { error } = squeeze(b, day); return error ? [s.bells.length > 1 ? `${b.name}: ${error}` : error] : []; });
  if (errors.length) return errors;
  const usual = new Set(review(s).filter((p) => p.kind === "teacher-twice").map((p) => p.lessons.join()));
  return review(onDay(s, day)).filter((p) => p.kind === "teacher-twice" && !usual.has(p.lessons.join())).map((p) => p.text);
}

export const PRESETS: { name: string; late?: number; early?: number; event?: number }[] = [
  { name: "One-hour delay", late: 60 }, { name: "Two-hour delay", late: 120 }, { name: "Early release", early: 120 }, { name: "Morning assembly", event: 60 },
];
/** A preset, fitted to when this school starts. */
export function fromPreset(s: School, p: (typeof PRESETS)[number]): SpecialDay {
  const start = Math.min(...s.bells.map((b) => b.slots[0]?.start ?? 1440));
  return newSpecial(p.name, { late: p.late ?? 0, early: p.early ?? 0, event: p.event ? { name: "Assembly", start, end: start + p.event } : null });
}
