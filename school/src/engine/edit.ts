import {
  allDays, count, groupsIn, look, uid,
  type Bell, type Cycle, type Grade, type Group, type Lesson, type Need, type School, type Slot, type Subject, type Teacher,
} from "./types";

// Changes to a school that touch more than one thing. Whatever pointed at something that's gone is tidied up.

const drop = (list: string[], gone: (x: string) => boolean) => (list.some(gone) ? list.filter((x) => !gone(x)) : list);

export const patchGrade = (s: School, id: string, p: Partial<Grade>): School => ({ ...s, grades: s.grades.map((g) => (g.id === id ? { ...g, ...p } : g)) });
export const patchTeacher = (s: School, id: string, p: Partial<Teacher>): School => ({ ...s, teachers: s.teachers.map((t) => (t.id === id ? { ...t, ...p } : t)) });
export const patchGroup = (s: School, id: string, p: Partial<Group>): School => ({ ...s, groups: s.groups.map((g) => (g.id === id ? { ...g, ...p } : g)) });
export const patchSubject = (s: School, id: string, p: Partial<Subject>): School => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...p } : x)) });
export const patchBell = (s: School, id: string, p: Partial<Bell>): School => ({ ...s, bells: s.bells.map((b) => (b.id === id ? { ...b, ...p } : b)) });
export const patchLesson = (s: School, id: string, p: Partial<Lesson>): School => ({ ...s, lessons: s.lessons.map((l) => (l.id === id ? { ...l, ...p } : l)) });
export const patchNeed = (s: School, grade: string, id: string, p: Partial<Need>): School =>
  ({ ...s, grades: s.grades.map((g) => (g.id === grade ? { ...g, needs: g.needs.map((n) => (n.id === id ? { ...n, ...p } : n)) } : g)) });

/** New bell times. Classes in a period that's gone, or that isn't for classes any more, lose their time but stay on the list. */
export function setSlots(s: School, bell: string, slots: Slot[]): School {
  const next = patchBell(s, bell, { slots: [...slots].sort((a, b) => a.start - b.start || a.end - b.end) });
  return settleSlots(next);
}
function settleSlots(s: School): School {
  const k = look(s);
  const isClass = (id: string) => k.slot.get(id)?.kind === "class";
  const gone = (id: string) => !k.slot.has(id.split("@")[0]);
  return {
    ...s,
    grades: s.grades.map((g) => ({ ...g, lunch: g.lunch && isClass(g.lunch) && k.slot.get(g.lunch)!.bell === g.bell ? g.lunch : null, specials: { ...g.specials, slots: g.specials.slots.map((x) => (x && isClass(x) && k.slot.get(x)!.bell === g.bell ? x : null)) } })),
    teachers: s.teachers.map((t) => ({ ...t, away: drop(t.away, gone), lunch: t.lunch && !gone(t.lunch) ? t.lunch : null })),
    lessons: s.lessons.map((l) => {
      if (!l.slot) return l;
      const at = k.slot.get(l.slot);
      const run = at ? k.bell.get(at.bell)!.slots.slice(at.at, at.at + l.len) : [];
      return run.length === l.len && run.every((x) => x.kind === "class") ? l : { ...l, slot: null, locked: false };
    }),
    specialDays: s.specialDays.map((d) => ({ ...d, skip: drop(d.skip, gone), set: Object.fromEntries(Object.entries(d.set).filter(([id]) => !gone(id))) })),
  };
}

/** Another set of bell times, starting as a copy. */
export function addBell(s: School, from: Bell, name: string): { school: School; id: string } {
  const bell = { id: uid(), name, slots: from.slots.map((x) => ({ ...x, id: uid() })) };
  return { school: { ...s, bells: [...s.bells, bell] }, id: bell.id };
}

/** Puts a grade on other bell times. Its classes go to the same period there: third stays third. */
export function moveGrade(s: School, id: string, bell: string): School {
  const k = look(s);
  const g = k.grade.get(id);
  if (!g || g.bell === bell || !k.bell.has(bell)) return s;
  const open = (b: string) => k.bell.get(b)!.slots.filter((x) => x.kind === "class");
  const from = open(g.bell), to = open(bell);
  const same = (slot: string | null) => (slot ? to[from.findIndex((x) => x.id === slot)]?.id ?? null : null);
  const mine = new Set(groupsIn(s, id).map((x) => x.id));
  return settleSlots({
    ...s,
    grades: s.grades.map((x) => (x.id === id ? { ...x, bell, lunch: same(x.lunch), specials: { ...x.specials, slots: x.specials.slots.map(same) } } : x)),
    lessons: s.lessons.map((l) => (l.slot && l.groups.some((x) => mine.has(x)) ? { ...l, slot: same(l.slot) } : l)),
  });
}
export function removeBell(s: School, id: string): School {
  const other = s.bells.find((b) => b.id !== id);
  if (!other) return s;
  const moved = s.grades.filter((g) => g.bell === id).reduce((x, g) => moveGrade(x, g.id, other.id), s);
  return settleSlots({ ...moved, bells: moved.bells.filter((b) => b.id !== id) });
}

/** Same every day, Monday to Friday, or A/B days. What happened every day still does. */
export function setCycle(s: School, cycle: Cycle, wanted: number): School {
  const days = cycle === "same" ? 1 : cycle === "week" ? 5 : Math.min(8, Math.max(2, wanted));
  if (cycle === s.cycle && days === s.days) return s;
  const full = allDays({ days });
  const before = s.days;
  return {
    ...s, cycle, days,
    grades: s.grades.map((g) => ({ ...g, needs: g.needs.map((n) => ({ ...n, days: n.days >= before ? days : Math.min(n.days, days) })) })),
    lessons: s.lessons.map((l) => ({ ...l, days: l.days === allDays({ days: before }) ? full : l.days & full || 1 })),
    teachers: s.teachers.map((t) => ({ ...t, away: drop(t.away, (x) => x.includes("@") && +x.split("@")[1] >= days) })),
    duties: s.duties.map((d) => ({ ...d, who: Array.from({ length: days }, (_, i) => d.who[i] ?? (before === 1 ? d.who[0] ?? [] : [])) })),
  };
}

const LETTER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
/** 5A, 5B and then 5C. Or 5-1, 5-2 and then 5-3. */
export function nextName(s: School, g: Grade): string {
  const mine = groupsIn(s, g.id).map((x) => x.name), taken = new Set(s.groups.map((x) => x.name.toLowerCase()));
  const last = mine[mine.length - 1] ?? "";
  const short = /^kinder/i.test(g.name) ? "K" : /^pre/i.test(g.name) ? "PK" : /\d+/.exec(g.name)?.[0] ?? `${g.name} `;
  const number = /^(.*?)(\d+)$/.exec(last);
  const styles = [/(\d[-. ]?|^(P|T)?K[-. ]?)[A-Z]$/i.test(last) ? (i: number) => last.slice(0, -1) + LETTER[i] : null, number && /[-. ]$/.test(number[1]) ? (i: number) => `${number[1]}${i + 1}` : null, (i: number) => short + LETTER[i], (i: number) => `${short}-${i + 1}`];
  for (const make of styles) if (make) for (let i = 0; i < LETTER.length; i++) { const n = make(i); if (!taken.has(n.toLowerCase())) return n; }
  return `${short}-${uid()}`;
}
export function addGroup(s: School, g: Grade): School {
  const last = s.groups.reduce((n, x, i) => (x.grade === g.id ? i : n), s.groups.length - 1);
  const group = { id: uid(), name: nextName(s, g), grade: g.id };
  return { ...s, groups: [...s.groups.slice(0, last + 1), group, ...s.groups.slice(last + 1)] };
}
export function removeGroup(s: School, id: string): School {
  const is = (x: string) => x === id;
  return {
    ...s,
    groups: s.groups.filter((g) => g.id !== id),
    // A need that was only for this class goes with it. It must not become everyone's.
    grades: s.grades.map((g) => ({ ...g, needs: g.needs.flatMap((n) => { const only = drop(n.only, is); return n.only.length && !only.length ? [] : [{ ...n, only }]; }) })),
    lessons: s.lessons.flatMap((l) => { const groups = drop(l.groups, is); return l.groups.length && !groups.length ? [] : [{ ...l, groups }]; }),
    teachers: s.teachers.map((t) => ({ ...t, own: t.own === id ? null : t.own, helps: t.helps.filter((h) => h.group !== id) })),
  };
}
export function removeGrade(s: School, id: string): School {
  const less = groupsIn(s, id).reduce((x, g) => removeGroup(x, g.id), s);
  return { ...less, grades: less.grades.filter((g) => g.id !== id), teachers: less.teachers.map((t) => ({ ...t, grades: drop(t.grades, (x) => x === id) })) };
}
export const removeTeacher = (s: School, id: string): School => ({
  ...s,
  teachers: s.teachers.filter((t) => t.id !== id),
  lessons: s.lessons.map((l) => ({ ...l, teachers: drop(l.teachers, (x) => x === id) })),
  duties: s.duties.map((d) => ({ ...d, who: d.who.map((w) => drop(w, (x) => x === id)) })),
});
export const removeSubject = (s: School, id: string): School => ({
  ...s,
  subjects: s.subjects.filter((x) => x.id !== id),
  grades: s.grades.map((g) => ({ ...g, needs: g.needs.filter((n) => n.subject !== id), specials: { ...g.specials, from: drop(g.specials.from, (x) => x === id) } })),
  teachers: s.teachers.map((t) => ({ ...t, subjects: drop(t.subjects, (x) => x === id), helps: t.helps.filter((h) => h.subject !== id) })),
  lessons: s.lessons.filter((l) => l.subject !== id),
});

/** The subject with this name, made if it's new. */
export function subjectNamed(s: School, name: string, special = false): { school: School; id: string } {
  const old = s.subjects.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
  if (old) return { school: s, id: old.id };
  const id = uid();
  return { school: { ...s, subjects: [...s.subjects, { id, name: name.trim(), special, atOnce: 1 }] }, id };
}

/** What one grade takes, given to others too. Needs for only some classes stay behind. */
export const copyNeeds = (s: School, from: Grade, to: string[]): School => ({
  ...s,
  grades: s.grades.map((g) => (to.includes(g.id) && g.id !== from.id ? { ...g, needs: from.needs.filter((n) => !n.only.length).map((n) => ({ ...n, id: uid() })), specials: { ...from.specials, slots: from.specials.slots.map(() => null) } } : g)),
});

/** Two lessons at one time that are really one: co-teachers, or two classes together. */
export function join(s: School, a: string, b: string): School {
  const [x, y] = [a, b].map((id) => s.lessons.find((l) => l.id === id));
  if (!x || !y) return s;
  const days = x.days & y.days;
  const made: Lesson = { ...x, days, subject: x.subject || y.subject, groups: [...new Set([...x.groups, ...y.groups])], teachers: [...new Set([...x.teachers, ...y.teachers])], len: Math.max(x.len, y.len) };
  // On days only one of them happens, it stays as it was.
  const rest = [x, y].flatMap((l) => (l.days & ~days ? [{ ...l, id: uid(), days: l.days & ~days }] : []));
  return { ...s, lessons: s.lessons.flatMap((l) => (l === x ? [made, ...rest] : l === y ? [] : [l])) };
}

/** Teachers who help in a lesson are remembered, so a new schedule keeps them together. */
export function setTeachers(s: School, id: string, teachers: string[]): School {
  const l = s.lessons.find((x) => x.id === id);
  if (!l) return s;
  const helpers = teachers.slice(1), left = l.teachers.slice(1).filter((t) => !helpers.includes(t));
  return {
    ...patchLesson(s, id, { teachers }),
    teachers: s.teachers.map((t) => {
      const mine = (h: { group: string; subject: string }) => l.groups.includes(h.group) && h.subject === l.subject;
      if (left.includes(t.id)) return { ...t, helps: t.helps.filter((h) => !mine(h)) };
      return helpers.includes(t.id) && l.subject && !t.helps.some(mine) ? { ...t, helps: [...t.helps, ...l.groups.map((group) => ({ group, subject: l.subject }))] } : t;
    }),
  };
}

/** Bell times from a few numbers: when school starts and ends, how many periods, and the minutes between. */
export function quickBells(o: { start: number; end: number; periods: number; between: number; homeroom: number }): Slot[] {
  const open = o.end - o.start - o.homeroom - o.between * (o.periods - (o.homeroom ? 0 : 1));
  const each = Math.floor(open / o.periods);
  if (o.periods < 1 || each < 10) return [];
  let spare = open - each * o.periods, at = o.start;
  const out: Slot[] = [];
  if (o.homeroom) { out.push({ id: uid(), name: "Homeroom", start: at, end: at + o.homeroom, kind: "fixed" }); at += o.homeroom + o.between; }
  for (let i = 1; i <= o.periods; i++) {
    const end = at + each + (spare-- > 0 ? 1 : 0);
    out.push({ id: uid(), name: `Period ${i}`, start: at, end, kind: "class" });
    at = end + o.between;
  }
  return out;
}

/** How many of a school's classes are placed, for the guide and the screens. */
export const progress = (s: School) => ({ placed: s.lessons.filter((l) => l.slot).length, all: s.lessons.length, periods: s.lessons.reduce((n, l) => n + count(l.days) * l.len, 0) });
