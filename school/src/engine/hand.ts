import { blocksOf, daysLabel, painter, type Entry, type Pack, type Person, type Plan, type What } from "../../../app/src/engine/staff";
import type { Schedule } from "../../../app/src/engine/types";
import { formatRange } from "../../../app/src/engine/time";
import { classDay, dutiesOf, teacherDay, type Part } from "./days";
import { lunchOf } from "./review";
import { onDay } from "./special";
import { allDays, dayNames, has, isAway, look, nameOf, overlap, shortDays, slotsOf, spanOf, type Duty, type Group, type Lesson, type School, type Teacher } from "./types";

// What leaves the school's schedule: each person's days for the staff link, who covers for someone who is
// out, and who gets which duty.

const WHAT: Record<Part["kind"], What | null> = { class: "class", lunch: "lunch", planning: "quiet", fixed: "quiet", nothing: null };

/** Days that turn out the same become one plan. */
function plansOf(s: School, entries: (s: School, day: number) => Entry[]): Plan[] {
  return [{ school: s, kind: "" }, ...s.specialDays.map((d) => ({ school: onDay(s, d), kind: d.name }))].flatMap(({ school, kind }) => {
    const by = new Map<string, Plan>();
    for (let d = 0; d < s.days; d++) {
      const list = entries(school, d);
      if (!list.some((e) => e.what === "class" || e.what === "duty")) continue;
      const key = JSON.stringify(list);
      const old = by.get(key);
      if (old) old.days |= 1 << d; else by.set(key, { days: 1 << d, kind, entries: list });
    }
    return [...by.values()];
  });
}
export const personOf = (s: School, t: Teacher): Person => ({
  name: t.name,
  plans: plansOf(s, (x, d) => [
    ...teacherDay(x, t, d).flatMap((p): Entry[] => (WHAT[p.kind] ? [{ name: p.name, start: p.start, end: p.end, what: WHAT[p.kind]! }] : [])),
    ...dutiesOf(x, t, d).map((y): Entry => ({ name: y.name, start: y.start, end: y.end, what: "duty" })),
  ]),
});
/** A class's own days, for its door. No duties, since students read it. */
export const doorOf = (s: School, g: Group): Person => ({
  name: g.name,
  plans: plansOf({ ...s, specialDays: [] }, (x, d) => classDay(x, g, d).flatMap((p): Entry[] => (WHAT[p.kind] ? [{ name: p.kind === "class" && p.who !== "No teacher" ? `${p.name}, ${p.who}` : p.name, start: p.start, end: p.end, what: WHAT[p.kind]! }] : []))),
});
export const packOf = (s: School, people: Person[]): Pack => ({ school: s.name.trim() || "Our school", cycle: s.cycle, days: s.days, from: s.cycle === "letters" ? s.from : "", to: s.cycle === "letters" ? s.to : "", people: people.filter((p) => p.plans.length) });

// ---- who is where ----

/** What someone is doing during a stretch of time, or nothing when they're free. */
export function busyWith(s: School, t: Teacher, day: number, span: { start: number; end: number }, not?: Duty): string {
  const l = s.lessons.find((x) => x.slot && x.teachers.includes(t.id) && has(x.days, day) && overlap(spanOf(s, x) ?? { start: 0, end: 0 }, span));
  if (l) return nameOf(s, l);
  const slots = s.bells.flatMap((b) => b.slots).filter((x) => overlap(x, span));
  if (slots.length && slots.every((x) => isAway(t, x.id, day))) return "Not at school";
  const lunch = lunchOf(s, t, day).slot;
  if (lunch && overlap(lunch, span)) return "Lunch";
  return s.duties.find((d) => d !== not && d.who[day]?.includes(t.id) && overlap(d, span))?.name ?? "";
}

export interface Gap {
  key: string;
  start: number;
  end: number;
  /** "2nd, 5A Math" */
  when: string;
  what: string;
  room: string;
  /** Someone already in the room, so nobody else is needed. */
  there: string;
  lesson: Lesson | null;
}
/** Everything that needs someone while these people are out, a period at a time. */
export function gapsFor(s: School, day: number, out: string[]): Gap[] {
  const k = look(s);
  const gaps = s.lessons.filter((l) => l.slot && has(l.days, day) && l.teachers.some((t) => out.includes(t))).flatMap((l) => {
    const there = l.teachers.filter((t) => !out.includes(t)).map((t) => k.teacher.get(t)?.name).filter(Boolean).join(" and ");
    return slotsOf(s, l).map((x): Gap => ({ key: `${l.id}|${x.id}`, start: x.start, end: x.end, when: x.name, what: nameOf(s, l), room: k.teacher.get(l.teachers[0])?.room ?? "", there, lesson: l }));
  });
  const duties = s.duties.filter((d) => d.who[day]?.some((t) => out.includes(t))).map((d): Gap => ({ key: d.id, start: d.start, end: d.end, when: "Duty", what: d.name, room: "", there: "", lesson: null }));
  return [...gaps, ...duties].sort((a, b) => a.start - b.start || a.end - b.end);
}
/** Who could take a gap, starting with whoever gives up the least. */
export function helpersFor(s: School, day: number, out: string[], gap: Gap, picks: Record<string, string>, gaps: Gap[]): Teacher[] {
  const taken = (t: Teacher) => gaps.filter((g) => g.key !== gap.key && picks[g.key] === t.id);
  const grade = look(s).group.get(gap.lesson?.groups[0] ?? "")?.grade;
  const free = (t: Teacher) => teacherDay(s, t, day).filter((p) => p.kind === "planning").length - t.planning;
  return s.teachers.filter((t) => !out.includes(t.id) && teacherDay(s, t, day).length > 0 && !busyWith(s, t, day, gap) && !taken(t).some((g) => overlap(g, gap)))
    .map((t) => ({ t, cost: taken(t).length * 3 - free(t) - (grade && t.grades.includes(grade) ? 0.5 : 0) })).sort((a, b) => a.cost - b.cost).map((x) => x.t);
}
/** Fills every gap that isn't filled yet. */
export function fillGaps(s: School, day: number, out: string[], picks: Record<string, string>): Record<string, string> {
  const gaps = gapsFor(s, day, out), next = { ...picks };
  for (const g of gaps) if (!g.there && !next[g.key]) { const t = helpersFor(s, day, out, g, next, gaps)[0]; if (t) next[g.key] = t.id; }
  return next;
}
export function coverText(s: School, day: number, out: string[], picks: Record<string, string>, h24 = false): string {
  const k = look(s);
  const who = (g: Gap) => (g.there ? `${g.there} (already there)` : picks[g.key] === "sub" ? "Sub" : k.teacher.get(picks[g.key])?.name ?? "NOBODY YET");
  return [`Out${s.cycle === "same" ? "" : ` ${dayNames(s)[day]}`}: ${out.map((t) => k.teacher.get(t)?.name).join(", ")}`, "",
    ...gapsFor(s, day, out).map((g) => `${g.when} ${formatRange(g.start, g.end, h24)}: ${g.what}${g.room ? ` (${/^\d/.test(g.room) ? `Room ${g.room}` : g.room})` : ""} - ${who(g)}`)].join("\n");
}

// ---- duties ----

/** Minutes of duty each person has in a cycle. */
export function dutyLoad(s: School): Map<string, number> {
  const out = new Map(s.teachers.map((t) => [t.id, 0]));
  for (const d of s.duties) for (const w of d.who) for (const t of w) out.set(t, (out.get(t) ?? 0) + d.end - d.start);
  return out;
}
/** Fills the empty places with whoever is free and has had the fewest duties. */
export function fillDuty(s: School, id: string): School {
  const duty = s.duties.find((d) => d.id === id);
  if (!duty) return s;
  const load = dutyLoad(s), who = duty.who.map((w) => [...w]);
  for (let d = 0; d < s.days; d++) {
    const free = s.teachers.filter((t) => !who[d].includes(t.id) && teacherDay(s, t, d).length > 0 && !busyWith(s, t, d, duty, duty))
      .sort((a, b) => load.get(a.id)! - load.get(b.id)! || s.teachers.indexOf(a) - s.teachers.indexOf(b));
    for (const t of free.slice(0, Math.max(0, duty.people - who[d].length))) { who[d].push(t.id); load.set(t.id, load.get(t.id)! + duty.end - duty.start); }
  }
  return { ...s, duties: s.duties.map((d) => (d.id === id ? { ...d, who } : d)) };
}

/** Everyone's place at one moment, for the office. */
export interface Here { group: Group; part: Part | null; room: string }
export function nowIn(s: School, day: number, t: number): { classes: Here[]; free: Teacher[] } {
  const k = look(s);
  const at = (p: Part) => t >= p.start && t < p.end;
  return {
    classes: s.groups.map((group) => {
      const part = classDay(s, group, day).find((p) => at(p) && p.kind !== "nothing") ?? null;
      const lead = part?.lesson ? k.teacher.get(part.lesson.teachers[0]) : undefined;
      const room = lead?.room ? (/^\d/.test(lead.room) ? `Room ${lead.room}` : lead.room) : "";
      return { group, part, room };
    }),
    free: s.teachers.filter((x) => teacherDay(s, x, day).some((p) => p.kind === "planning" && at(p))),
  };
}

/**
 * A person's or class's usual days for paper. When only the names change from day to day, they share one
 * page: "Mon Art, Tue Music". Otherwise there's a page for each kind of day.
 */
export function pagesOf(p: Pack, person: Person): { schedule: Schedule; label: string }[] {
  const plans = person.plans.filter((x) => !x.kind);
  const shape = (x: Plan) => x.entries.map((e) => `${e.start}-${e.end}${e.what === "duty" ? "d" : ""}`).join();
  const make = (entries: Entry[], label: string) => ({ label, schedule: { id: person.name + label, name: [person.name, label].filter(Boolean).join(", "), blocks: blocksOf(entries, painter(), (i) => String(i)) } });
  if (plans.length > 1 && plans.reduce((m, x) => m | x.days, 0) === allDays({ days: p.days }) && plans.every((x) => shape(x) === shape(plans[0]))) {
    const short = shortDays({ cycle: p.cycle, days: p.days });
    return [make(plans[0].entries.map((e, i) => {
      const by = new Map<string, number[]>();
      short.forEach((_, d) => { const x = plans.find((y) => has(y.days, d))!.entries[i].name; by.set(x, [...(by.get(x) ?? []), d]); });
      return by.size === 1 ? e : { ...e, name: [...by].map(([name, days]) => `${days.map((d) => short[d]).join("/")} ${name.replace(/, [^,]+$/, "")}`).join(", ") };
    }), "")];
  }
  return plans.map((x) => make(x.entries, daysLabel(p, x.days)));
}
