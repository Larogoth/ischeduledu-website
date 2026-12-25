import {
  classSlots, count, dayNames, groupsIn, has, isAway, look, lunchSlot, nameOf, overlap, slotsOf, spanOf, takers,
  type Lesson, type School, type Slot, type Teacher,
} from "./types";

// Looks the finished schedule over the way a careful principal would. It shares no code with the part
// that makes schedules, so a mistake there gets caught here.

export type Kind = "class-twice" | "teacher-twice" | "no-lunch" | "no-planning" | "nowhere" | "no-teacher" | "missing" | "no-time" | "at-lunch" | "away" | "duty";
export interface Problem {
  kind: Kind;
  /** The schedule can't work like this. The rest are worth a look. */
  serious: boolean;
  text: string;
  day: number;
  lessons: string[];
  teacher?: string;
  group?: string;
}

const list = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** "on Monday", or nothing when it's the same every day. */
function when(s: School, days: number): string {
  if (count(days) === s.days) return "";
  const names = dayNames(s).filter((_, d) => has(days, d));
  return ` on ${list(s.cycle === "letters" ? names.map((n) => `${n}s`) : names)}`;
}

/** The lunch a teacher has: one that's set, or the first of their grades' lunches they are free for. */
export function lunchOf(s: School, t: Teacher, day: number, mine = s.lessons.filter((l) => l.slot && l.teachers.includes(t.id))): { slot: Slot | null; known: boolean } {
  const k = look(s);
  const set = t.lunch ? k.slot.get(t.lunch) : undefined;
  const tally = new Map<string, number>();
  for (const l of mine) for (const g of l.groups) { const id = k.group.get(g)?.grade; if (id) tally.set(id, (tally.get(id) ?? 0) + count(l.days)); }
  const ids = tally.size ? [...tally].sort((a, b) => b[1] - a[1]).map((x) => x[0]) : t.grades.length ? t.grades : s.grades.map((g) => g.id);
  const options = set ? [set] : ids.flatMap((id) => { const g = k.grade.get(id); const x = g && lunchSlot(s, g); return x ? [x] : []; });
  if (!options.length) return { slot: null, known: false };
  const busy = mine.filter((l) => has(l.days, day)).map((l) => spanOf(s, l)!);
  return { slot: options.find((x) => !isAway(t, x.id, day) && !busy.some((b) => overlap(b, x))) ?? null, known: true };
}

/** Periods a teacher has free on a day, lunch aside. */
export function freeSlots(s: School, t: Teacher, day: number, mine = s.lessons.filter((l) => l.slot && l.teachers.includes(t.id))): Slot[] {
  const k = look(s);
  const today = mine.filter((l) => has(l.days, day));
  const bells = new Set(today.map((l) => k.slot.get(l.slot!)!.bell));
  if (!bells.size) for (const g of s.grades) if (t.grades.includes(g.id)) bells.add(g.bell);
  if (!bells.size && s.bells[0]) bells.add(s.bells[0].id);
  const busy = today.map((l) => spanOf(s, l)!);
  const lunch = lunchOf(s, t, day, mine).slot;
  if (lunch) busy.push(lunch);
  const out: Slot[] = [];
  for (const b of s.bells) if (bells.has(b.id)) for (const x of b.slots) if (x.kind === "class" && !isAway(t, x.id, day) && ![...busy, ...out].some((y) => overlap(x, y))) out.push(x);
  return out.sort((a, b) => a.start - b.start);
}

export function review(s: School): Problem[] {
  const k = look(s);
  const out: Problem[] = [];
  const placed = s.lessons.filter((l) => l.slot && k.slot.has(l.slot));
  const span = new Map(placed.map((l) => [l.id, spanOf(s, l)!]));
  const teacher = (id: string) => k.teacher.get(id)?.name || "A teacher";

  // Two places at once
  const pairs = (mine: Lesson[], say: (a: Lesson, b: Lesson, days: number) => Omit<Problem, "serious" | "day" | "lessons">) => {
    for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) {
      const [a, b] = [mine[i], mine[j]];
      const days = a.days & b.days;
      if (days && overlap(span.get(a.id)!, span.get(b.id)!)) out.push({ ...say(a, b, days), serious: true, day: Math.log2(days & -days), lessons: [a.id, b.id] });
    }
  };
  const at = (l: Lesson) => k.slot.get(l.slot!)!.name;
  for (const g of s.groups) {
    pairs(placed.filter((l) => l.groups.includes(g.id)), (a, b, days) => {
      const who = [a, b].map((l) => l.teachers.map(teacher).join(" and ") || "no teacher");
      return { kind: "class-twice", group: g.id, text: `${g.name} is in two places in ${at(a)}${when(s, days)}: ${who[0]} and ${who[1]} both have them.` };
    });
  }
  for (const t of s.teachers) {
    pairs(placed.filter((l) => l.teachers.includes(t.id)), (a, b, days) => ({ kind: "teacher-twice", teacher: t.id, text: `${t.name} has ${nameOf(s, a)} and ${nameOf(s, b)} at the same time in ${at(a)}${when(s, days)}.` }));
  }

  // A subject nobody teaches is one thing to fix, not one for every class
  const alone = new Map<string, Lesson[]>();
  for (const l of placed) if (!l.teachers.length && !s.teachers.some((t) => t.subjects.includes(l.subject))) alone.set(l.subject, [...(alone.get(l.subject) ?? []), l]);
  const several = new Set([...alone].filter(([, x]) => x.length > 1).map(([id]) => id));
  if (!s.teachers.length && placed.length) out.push({ kind: "no-teacher", serious: true, day: 0, lessons: [], text: "There are no teachers on this schedule yet." });
  else for (const id of several) out.push({ kind: "no-teacher", serious: true, day: 0, lessons: [], text: `${k.subject.get(id)?.name || "A subject"} has no teacher yet.` });

  // Lessons on their own
  for (const l of s.lessons) {
    const day = Math.max(0, Math.log2(l.days & -l.days));
    if (!l.slot || !k.slot.has(l.slot)) { out.push({ kind: "no-time", serious: true, day, lessons: [l.id], group: l.groups[0], text: `${nameOf(s, l)} isn't on the schedule yet.` }); continue; }
    if (!l.teachers.length && s.teachers.length && !several.has(l.subject)) out.push({ kind: "no-teacher", serious: true, day, lessons: [l.id], group: l.groups[0], text: `${nameOf(s, l)} in ${at(l)} has no teacher.` });
    for (const id of l.groups) {
      const g = k.group.get(id), grade = g && k.grade.get(g.grade), lunch = grade && lunchSlot(s, grade);
      if (lunch && overlap(lunch, span.get(l.id)!)) out.push({ kind: "at-lunch", serious: true, day, lessons: [l.id], group: id, text: `${g.name} has ${k.subject.get(l.subject)?.name || "a class"} during its lunch.` });
    }
    for (const id of l.teachers) {
      const t = k.teacher.get(id);
      let days = 0;
      if (t) for (let d = 0; d < s.days; d++) if (has(l.days, d) && slotsOf(s, l).some((x) => isAway(t, x.id, d))) days |= 1 << d;
      if (t && days) out.push({ kind: "away", serious: true, day: Math.log2(days & -days), lessons: [l.id], teacher: id, text: `${t.name} isn't at school in ${at(l)}${when(s, days)}, but has ${nameOf(s, l)}.` });
    }
  }

  // Everyone eats and plans
  for (const t of s.teachers) {
    const mine = placed.filter((l) => l.teachers.includes(t.id));
    let hungry = 0, short = 0, least = 99;
    for (let d = 0; d < s.days; d++) {
      const today = mine.filter((l) => has(l.days, d));
      if (!today.length) continue;
      const lunch = lunchOf(s, t, d, mine);
      if (lunch.known && !lunch.slot) hungry |= 1 << d;
      const n = freeSlots(s, t, d, mine).length;
      if (n < t.planning) { short |= 1 << d; least = Math.min(least, n); }
    }
    const day = (m: number) => Math.log2(m & -m);
    if (hungry) out.push({ kind: "no-lunch", serious: true, day: day(hungry), lessons: [], teacher: t.id, text: `${t.name} has no lunch${when(s, hungry)}.` });
    if (short) out.push({ kind: "no-planning", serious: true, day: day(short), lessons: [], teacher: t.id, text: `${t.name} has ${least ? `only ${least}` : "no"} planning${least > 1 ? " periods" : least ? " period" : ""}${when(s, short)}.` });
  }

  // Every class has somewhere to be
  for (const g of s.groups) {
    const grade = k.grade.get(g.grade);
    const mine = placed.filter((l) => l.groups.includes(g.id));
    if (!grade || !mine.length) continue;
    for (const x of classSlots(s, grade)) {
      let days = 0;
      for (let d = 0; d < s.days; d++) if (!mine.some((l) => has(l.days, d) && overlap(span.get(l.id)!, x))) days |= 1 << d;
      if (days) out.push({ kind: "nowhere", serious: false, day: Math.log2(days & -days), lessons: [], group: g.id, text: `${g.name} has nothing in ${x.name}${when(s, days)}.` });
    }
  }
  // Each grade gets what it's meant to
  for (const g of s.grades) {
    for (const n of g.needs) {
      for (const c of takers(s, g, n)) {
        const got = s.lessons.filter((l) => l.subject === n.subject && l.groups.includes(c.id)).reduce((sum, l) => sum + count(l.days) * l.len, 0);
        const want = Math.min(n.days, s.days) * n.len;
        if (got < want) out.push({ kind: "missing", serious: false, day: 0, lessons: [], group: c.id, text: `${c.name} ${got ? `has ${got} of ${want} periods of` : "doesn't have"} ${k.subject.get(n.subject)?.name}.` });
      }
    }
  }

  // Duties
  for (const duty of s.duties) {
    for (const id of new Set(duty.who.flat())) {
      const t = k.teacher.get(id);
      if (!t) continue;
      let days = 0, hungry = 0, clash: Lesson | undefined;
      for (let d = 0; d < s.days; d++) {
        if (!duty.who[d]?.includes(id)) continue;
        // A few minutes at the start or end of class is normal. More than ten means someone else has the class.
        const l = placed.find((x) => x.teachers.includes(id) && has(x.days, d) && Math.min(span.get(x.id)!.end, duty.end) - Math.max(span.get(x.id)!.start, duty.start) > 10);
        if (l) { clash ??= l; days |= 1 << d; }
        const lunch = lunchOf(s, t, d).slot;
        if (lunch && overlap(lunch, duty)) hungry |= 1 << d;
      }
      const first = (m: number) => Math.log2(m & -m);
      if (clash) out.push({ kind: "duty", serious: false, day: first(days), lessons: [clash.id], teacher: id, text: `${t.name} has ${duty.name} during ${nameOf(s, clash)}${when(s, days)}.` });
      if (hungry) out.push({ kind: "duty", serious: false, day: first(hungry), lessons: [], teacher: id, text: `${t.name} has ${duty.name} during lunch${when(s, hungry)}.` });
    }
  }
  for (let i = 0; i < s.duties.length; i++) {
    const duty = s.duties[i];
    for (let d = 0; d < s.days; d++) {
      for (const id of duty.who[d] ?? []) {
        const other = s.duties.slice(i + 1).find((o) => overlap(o, duty) && o.who[d]?.includes(id));
        if (other) out.push({ kind: "duty", serious: true, day: d, lessons: [], teacher: id, text: `${teacher(id)} has ${duty.name} and ${other.name} at the same time${when(s, 1 << d)}.` });
      }
    }
  }
  return out.sort((a, b) => +b.serious - +a.serious);
}

/** Classes a grade has, for "5A to 5D". */
export const groupNames = (s: School, grade: string) => list(groupsIn(s, grade).map((g) => g.name));
