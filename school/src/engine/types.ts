import { LETTERS, uid as longId, type ISODate, type Minutes } from "../../../app/src/engine/types";

// One school's master schedule. A lesson is a class of students with a teacher at a time, on some of the cycle's days.
// No student is ever named here: the smallest thing is a class, like 5A.

export interface Slot {
  id: string;
  name: string;
  start: Minutes;
  end: Minutes;
  /** class: something is taught. lunch: this bell schedule's own lunch. fixed: the same for everyone, like homeroom or recess. */
  kind: "class" | "lunch" | "fixed";
}
export interface Bell { id: string; name: string; slots: Slot[] }

/** Something a grade takes: Math every day, or Science on 3 of 5 days. */
export interface Need {
  id: string;
  subject: string;
  /** How many days of the cycle. */
  days: number;
  /** 2 for a double period. */
  len: number;
  /** Only these classes take it. Empty: all of them. */
  only: string[];
}
export interface Grade {
  id: string;
  name: string;
  bell: string;
  /** The class period this grade eats in, when its bell schedule has no lunch of its own. */
  lunch: string | null;
  needs: Need[];
  specials: {
    /** One entry for each special a day. Null: let the maker pick the period. */
    slots: (string | null)[];
    /** Subjects the classes take turns in. Empty: every special. */
    from: string[];
    /** The whole grade goes at once, so its teachers plan together. */
    together: boolean;
  };
}
export interface Group { id: string; name: string; grade: string }
export interface Subject { id: string; name: string; /** Art, music, PE, electives. */ special: boolean; /** Classes one teacher takes at once. */ atOnce: number }
export interface Teacher {
  id: string;
  name: string;
  room: string;
  subjects: string[];
  /** Empty: any grade. */
  grades: string[];
  /** Their own class, for whom they teach everything they can. */
  own: string | null;
  /** Planning periods a day. */
  planning: number;
  /** Not at school: "slot" on every day, or "slot@day". */
  away: string[];
  /** A set lunch, when it isn't worked out from their grades. */
  lunch: string | null;
  /** Classes they co-teach. */
  helps: { group: string; subject: string }[];
}
export interface Lesson {
  id: string;
  subject: string;
  groups: string[];
  /** The lead teacher first, then co-teachers. */
  teachers: string[];
  slot: string | null;
  len: number;
  /** One bit for each day of the cycle. */
  days: number;
  locked: boolean;
  /** What the school's own spreadsheet called it. */
  label?: string;
}
export interface Duty {
  id: string;
  name: string;
  start: Minutes;
  end: Minutes;
  /** How many people it takes. */
  people: number;
  /** Teachers on it, for each day of the cycle. */
  who: string[][];
}
/** A delay, an early release or an assembly: the usual bells, made to fit the time there is. */
export interface SpecialDay {
  id: string;
  name: string;
  /** Minutes later than usual that school starts. */
  late: Minutes;
  /** Minutes earlier than usual that it lets out. */
  early: Minutes;
  event: { name: string; start: Minutes; end: Minutes } | null;
  /** Periods left out that day. */
  skip: string[];
  /** Times set by hand. */
  set: Record<string, [Minutes, Minutes]>;
}
export type Cycle = "same" | "week" | "letters";
export interface School {
  v: 1;
  /** Stays the same through changes, copies and backups, so its staff link can be found again. */
  id: string;
  name: string;
  /** How it was started, so the guide shows the right steps. */
  how: "sheet" | "scratch" | "sample";
  cycle: Cycle;
  days: number;
  /** First and last day of school, for A/B days. */
  from: ISODate;
  to: ISODate;
  bells: Bell[];
  grades: Grade[];
  groups: Group[];
  subjects: Subject[];
  teachers: Teacher[];
  lessons: Lesson[];
  duties: Duty[];
  specialDays: SpecialDay[];
  /** Things ticked off in the guide. */
  ticks: string[];
}

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export const dayNames = (s: Pick<School, "cycle" | "days">): string[] =>
  s.cycle === "week" ? WEEKDAYS : s.cycle === "letters" ? LETTERS.slice(0, s.days).map((l) => `${l} day`) : ["Every day"];
export const shortDays = (s: Pick<School, "cycle" | "days">): string[] =>
  s.cycle === "week" ? WEEKDAYS.map((d) => d.slice(0, 3)) : s.cycle === "letters" ? LETTERS.slice(0, s.days) : [""];

let n = 0;
/** Short, so a whole school fits in a link. */
export const uid = () => (n++, longId().replace(/-/g, "").slice(0, 7) + (n % 1296).toString(36).padStart(2, "0"));

export const allDays = (s: Pick<School, "days">) => (1 << s.days) - 1;
export const has = (mask: number, day: number) => (mask >> day & 1) === 1;
export const count = (mask: number) => { let c = 0; for (let m = mask; m; m &= m - 1) c++; return c; };

/** Things found by id, worked out once for each version of the school. */
export interface Look {
  slot: Map<string, Slot & { bell: string; at: number }>;
  bell: Map<string, Bell>;
  grade: Map<string, Grade>;
  group: Map<string, Group>;
  subject: Map<string, Subject>;
  teacher: Map<string, Teacher>;
}
const seen = new WeakMap<School, Look>();
export function look(s: School): Look {
  const old = seen.get(s);
  if (old) return old;
  const by = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
  const made: Look = {
    slot: new Map(s.bells.flatMap((b) => b.slots.map((x, at) => [x.id, { ...x, bell: b.id, at }] as const))),
    bell: by(s.bells), grade: by(s.grades), group: by(s.groups), subject: by(s.subjects), teacher: by(s.teachers),
  };
  seen.set(s, made);
  return made;
}

/** The periods a lesson covers. More than one for a double period. */
export function slotsOf(s: School, l: Pick<Lesson, "slot" | "len">): Slot[] {
  const first = l.slot ? look(s).slot.get(l.slot) : undefined;
  return first ? look(s).bell.get(first.bell)!.slots.slice(first.at, first.at + Math.max(1, l.len)) : [];
}
export function spanOf(s: School, l: Pick<Lesson, "slot" | "len">): { start: Minutes; end: Minutes } | null {
  const list = slotsOf(s, l);
  return list.length ? { start: list[0].start, end: list[list.length - 1].end } : null;
}
export const overlap = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && b.start < a.end;

/** When a grade eats, as one period of its bell schedule. */
export function lunchSlot(s: School, g: Grade): Slot | null {
  const bell = look(s).bell.get(g.bell);
  return bell?.slots.find((x) => x.kind === "lunch") ?? bell?.slots.find((x) => x.id === g.lunch) ?? null;
}
/** The periods a grade can have class in. */
export const classSlots = (s: School, g: Grade): Slot[] => {
  const lunch = lunchSlot(s, g);
  return look(s).bell.get(g.bell)?.slots.filter((x) => x.kind === "class" && x.id !== lunch?.id) ?? [];
};
export const isAway = (t: Teacher, slot: string, day: number) => t.away.includes(slot) || t.away.includes(`${slot}@${day}`);
export const groupsIn = (s: School, grade: string) => s.groups.filter((g) => g.grade === grade);
export const takers = (s: School, g: Grade, n: Need) => groupsIn(s, g.id).filter((x) => !n.only.length || n.only.includes(x.id));
/** Specials a grade's classes take turns in. */
export const specialsOf = (s: School, g: Grade): Subject[] => {
  const all = s.subjects.filter((x) => x.special);
  const some = all.filter((x) => g.specials.from.includes(x.id));
  return some.length ? some : all;
};

/** What a class is called on the board: "5A Math", or whatever the school's spreadsheet said. */
export function nameOf(s: School, l: Lesson): string {
  const k = look(s);
  const groups = l.groups.map((g) => k.group.get(g)?.name).filter(Boolean).join(" + ");
  const subject = k.subject.get(l.subject)?.name ?? "";
  return [groups, subject].filter(Boolean).join(" ") || l.label || "Class";
}
