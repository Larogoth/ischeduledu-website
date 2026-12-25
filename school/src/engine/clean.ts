/* eslint-disable @typescript-eslint/no-explicit-any -- reads files and links of unknown shape */
import { quickBells } from "./edit";
import { allDays, uid, type Bell, type Duty, type Grade, type Lesson, type School, type SpecialDay, type Teacher } from "./types";

const obj = (x: unknown): Record<string, any> => (x && typeof x === "object" && !Array.isArray(x) ? (x as any) : {});
const list = (x: unknown, most = 600): any[] => (Array.isArray(x) ? x.slice(0, most) : []);
const str = (x: unknown, most = 80) => (typeof x === "string" || typeof x === "number" ? String(x).slice(0, most) : "");
const int = (x: unknown, low: number, high: number, or: number) => (Number.isInteger(x) && (x as number) >= low && (x as number) <= high ? (x as number) : or);
const minute = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 1440;
const date = (x: unknown) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : "");

/** Takes a saved school, a file or a link of any quality and returns one every screen can rely on. */
export function cleanSchool(raw: unknown): School {
  const r = obj(raw);
  const cycle = (["same", "week", "letters"] as const).find((c) => c === r.cycle) ?? "same";
  const days = cycle === "same" ? 1 : cycle === "week" ? 5 : int(r.days, 2, 8, 2);
  /** Things with an id of their own. A second one with the same id is dropped. */
  const each = <T extends { id: string }>(x: unknown, make: (o: Record<string, any>, id: string) => T | null, most?: number, used = new Set<string>()): T[] =>
    list(x, most).flatMap((o) => {
      const id = str(obj(o).id, 40);
      if (!id || used.has(id) || id.includes("@")) return [];
      const made = make(obj(o), id);
      if (!made) return [];
      used.add(id);
      return [made];
    });

  const slotIds = new Set<string>();
  const bells = each<Bell>(r.bells, (b, id) => {
    const slots = each(b.slots, (x, id) => (minute(x.start) && minute(x.end) && x.end > x.start
      ? { id, name: str(x.name, 40) || "Period", start: x.start as number, end: x.end as number, kind: (["class", "lunch", "fixed"] as const).find((k) => k === x.kind) ?? "class" } : null), 40, slotIds).sort((a, z) => a.start - z.start || a.end - z.end);
    return slots.length ? { id, name: str(b.name, 40) || "Bell schedule", slots } : null;
  }, 12);
  if (!bells.length) bells.push({ id: "bells", name: "Bell schedule", slots: quickBells({ start: 480, end: 900, periods: 7, between: 3, homeroom: 10 }) });
  const slot = new Map(bells.flatMap((b) => b.slots.map((x, at) => [x.id, { bell: b, at, x }] as const)));
  const isClass = (id: unknown) => typeof id === "string" && slot.get(id)?.x.kind === "class";

  const subjects = each(r.subjects, (x, id) => ({ id, name: str(x.name, 40) || "Subject", special: x.special === true, atOnce: int(x.atOnce, 1, 9, 1) }), 200);
  const subject = new Set(subjects.map((x) => x.id));
  const grades = each<Grade>(r.grades, (g, id) => {
    const bell = bells.find((b) => b.id === g.bell) ?? bells[0];
    const mine = (x: unknown) => (isClass(x) && slot.get(x as string)!.bell === bell ? (x as string) : null);
    const sp = obj(g.specials);
    return { id, name: str(g.name, 40) || "Grade", bell: bell.id, lunch: mine(g.lunch), needs: list(g.needs, 60).flatMap((n, i) => (subject.has(obj(n).subject) ? [{ id: str(n.id, 40) || `n${i}`, subject: n.subject as string, days: Math.min(days, int(n.days, 1, 8, days)), len: int(n.len, 1, 4, 1), only: list(n.only).map((x) => str(x, 40)) }] : [])),
      specials: { slots: list(sp.slots, 4).map(mine), from: list(sp.from).filter((x) => subject.has(x)), together: sp.together !== false } };
  }, 40);
  const grade = new Set(grades.map((g) => g.id));
  const groups = each(r.groups, (g, id) => (grade.has(g.grade) ? { id, name: str(g.name, 40) || "Class", grade: g.grade as string } : null), 300);
  const group = new Set(groups.map((g) => g.id));
  for (const g of grades) for (const n of g.needs) n.only = n.only.filter((x) => group.has(x));

  const teachers = each<Teacher>(r.teachers, (t, id) => ({
    id, name: str(t.name, 60) || "Teacher", room: str(t.room, 30), subjects: list(t.subjects).filter((x) => subject.has(x)), grades: list(t.grades).filter((x) => grade.has(x)), own: group.has(t.own) ? t.own : null, planning: int(t.planning, 0, 5, 1),
    away: list(t.away).filter((x) => { const [a, d] = str(x).split("@"); return slot.has(a) && (d === undefined || (/^\d$/.test(d) && +d < days)); }), lunch: slot.has(t.lunch) ? t.lunch : null,
    helps: list(t.helps).flatMap((h) => (group.has(obj(h).group) && subject.has(h.subject) ? [{ group: h.group as string, subject: h.subject as string }] : [])),
  }), 500);
  const teacher = new Set(teachers.map((t) => t.id));
  const lessons = each<Lesson>(r.lessons, (l, id) => {
    const len = int(l.len, 1, 4, 1);
    const at = isClass(l.slot) ? slot.get(l.slot)! : null;
    const fits = at && at.bell.slots.slice(at.at, at.at + len).filter((x) => x.kind === "class").length === len;
    return { id, subject: subject.has(l.subject) ? l.subject : "", groups: [...new Set<string>(list(l.groups).filter((x) => group.has(x)))], teachers: [...new Set<string>(list(l.teachers).filter((x) => teacher.has(x)))], slot: fits ? l.slot : null, len,
      days: (Number.isInteger(l.days) ? l.days & allDays({ days }) : 0) || allDays({ days }), locked: l.locked === true && !!fits, ...(l.label ? { label: str(l.label) } : {}) };
  }, 6000);
  const duties = each<Duty>(r.duties, (d, id) => (minute(d.start) && minute(d.end) && d.end > d.start
    ? { id, name: str(d.name, 60) || "Duty", start: d.start, end: d.end, people: int(d.people, 1, 20, 1), who: Array.from({ length: days }, (_, i) => [...new Set<string>(list(list(d.who)[i]).filter((x) => teacher.has(x)))]) } : null), 200);
  const specialDays = each<SpecialDay>(r.specialDays, (d, id) => {
    const e = obj(d.event);
    return { id, name: str(d.name, 40) || "Special day", late: int(d.late, 0, 600, 0), early: int(d.early, 0, 600, 0), event: minute(e.start) && minute(e.end) && e.end > e.start ? { name: str(e.name, 60) || "Event", start: e.start, end: e.end } : null, skip: list(d.skip).filter((x) => slot.has(x)),
      set: Object.fromEntries(Object.entries(obj(d.set)).filter(([k, v]) => slot.has(k) && Array.isArray(v) && minute(v[0]) && minute(v[1]) && v[1] > v[0]).map(([k, v]) => [k, [v[0], v[1]] as [number, number]])) };
  }, 20);
  return {
    v: 1, id: str(r.id, 40) || uid(), name: str(r.name, 60), how: (["sheet", "scratch", "sample"] as const).find((h) => h === r.how) ?? "scratch", cycle, days, from: date(r.from), to: date(r.to),
    bells, grades, groups, subjects, teachers, lessons, duties, specialDays, ticks: [...new Set(list(r.ticks, 100).map((x) => str(x, 40)))],
  };
}
