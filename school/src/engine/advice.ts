import { attempt } from "./solve";
import { busyWith } from "./hand";
import { openFor } from "./move";
import { classSlots, groupsIn, look, slotsOf, type Grade, type Lesson, type School } from "./types";

// When everything can't fit, these are the changes a scheduler would try. Each one is tested before it's
// suggested, so "this would make it fit" is always true.

export interface Idea { text: string; button: string; school: School }

const withGrade = (s: School, g: Grade, patch: Partial<Grade>): School => ({ ...s, grades: s.grades.map((x) => (x.id === g.id ? { ...x, ...patch } : x)) });

function ideas(s: School): Idea[] {
  const k = look(s);
  const out: Idea[] = [];
  const stuck = s.lessons.filter((l) => !l.slot);
  const hot = new Set(stuck.flatMap((l) => l.groups.map((g) => k.group.get(g)?.grade)));
  const grades = [...s.grades].sort((a, b) => +hot.has(b.id) - +hot.has(a.id));
  for (const g of grades) {
    for (const n of g.needs) {
      const name = k.subject.get(n.subject)?.name;
      if (n.len > 1) out.push({ button: "Split it up", text: `Let ${g.name}'s ${name} be two separate periods, not a double.`, school: withGrade(s, g, { needs: g.needs.flatMap((x) => (x === n ? [{ ...x, len: 1 }, { ...x, id: `${x.id}b`, len: 1 }] : [x])) }) });
    }
  }
  for (const g of grades) {
    if (g.specials.slots.some(Boolean)) out.push({ button: "Let it pick", text: `Let the maker pick when ${g.name} has specials.`, school: withGrade(s, g, { specials: { ...g.specials, slots: g.specials.slots.map(() => null) } }) });
  }
  for (const g of grades) {
    if (!g.lunch || k.bell.get(g.bell)?.slots.some((x) => x.kind === "lunch")) continue;
    const all = k.bell.get(g.bell)?.slots.filter((x) => x.kind === "class") ?? [];
    const i = all.findIndex((x) => x.id === g.lunch);
    for (const x of [all[i + 1], all[i - 1]]) if (x && !g.specials.slots.includes(x.id)) out.push({ button: "Move lunch", text: `Move ${g.name}'s lunch to ${x.name}.`, school: withGrade(s, g, { lunch: x.id }) });
  }
  const subjects = new Map(stuck.filter((l) => l.groups.length).map((l) => [`${k.group.get(l.groups[0])!.grade}|${l.subject}`, l] as const));
  for (const [key, l] of subjects) {
    const g = k.grade.get(key.split("|")[0]);
    const x = k.subject.get(l.subject);
    if (!g || !x) continue;
    const id = `extra${s.teachers.length}`;
    out.push({ button: "Add a teacher", text: `Add another ${x.name} teacher for ${g.name}.`, school: { ...s, teachers: [...s.teachers, { id, name: `New ${x.name} teacher`, room: "", subjects: [x.id], grades: x.special ? [] : [g.id], own: null, planning: 1, away: [], lunch: null, helps: [] }] } });
  }
  for (const g of grades) {
    if (g.specials.slots.length && g.specials.together && groupsIn(s, g.id).length > 1) out.push({ button: "Spread them out", text: `Let ${g.name}'s classes go to specials at different times. The teachers would lose their shared planning.`, school: withGrade(s, g, { specials: { ...g.specials, together: false, slots: g.specials.slots.map(() => null) } }) });
  }
  const two = s.teachers.filter((t) => t.planning > 1);
  if (two.length) out.push({ button: "One planning", text: "Give every teacher one planning period, not two.", school: { ...s, teachers: s.teachers.map((t) => ({ ...t, planning: Math.min(1, t.planning) })) } });
  return out;
}

/** Tries each idea for a moment. Yields between tries so the page stays quick. */
export function* advise(s: School, most = 3, ms = 5000): Generator<Idea[], Idea[]> {
  const from = Date.now();
  const good: Idea[] = [];
  const list = ideas(s);
  for (let round = 0; round < 6 && good.length < most; round++) {
    for (const idea of list) {
      if (good.includes(idea) || good.length >= most) continue;
      if (Date.now() - from > ms) return good;
      const r = attempt(idea.school, {}, 77 + round);
      if (!r.left && !r.unstaffed) good.push(idea);
      yield good;
    }
  }
  return good;
}

/** Periods a class still has open, or has too many of, for each grade. */
export function fill(s: School, g: Grade): { open: number; used: number; classes: { group: string; used: number }[] } {
  const open = classSlots(s, g).length * s.days;
  const special = g.specials.slots.length * s.days;
  const classes = groupsIn(s, g.id).map((c) => ({ group: c.id, used: special + g.needs.filter((n) => !n.only.length || n.only.includes(c.id)).reduce((sum, n) => sum + Math.min(n.days, s.days) * n.len, 0) }));
  return { open, used: Math.max(0, special, ...classes.map((c) => c.used)), classes };
}

/** Why one lesson has no time, in words. Only says what it has checked. */
export function whyStuck(s: School, l: Lesson): string {
  const k = look(s);
  const g = k.group.get(l.groups[0] ?? ""), grade = g && k.grade.get(g.grade);
  if (!g || !grade) return "";
  const f = fill(s, grade);
  const per = s.cycle === "same" ? "a day" : s.cycle === "week" ? "a week" : "in the cycle";
  if (f.used > f.open) return `${grade.name} takes ${f.used} periods ${per}, and its day only has room for ${f.open}.`;
  if (!l.teachers.length) return "Nobody who can teach it has time left.";
  const days = Array.from({ length: s.days }, (_, d) => d);
  const open = days.map((d) => openFor(s, g.id, d));
  const runs = (d: number) => open[d].filter((x) => { const run = slotsOf(s, { slot: x.id, len: l.len }); return run.length === l.len && run.every((y) => open[d].some((z) => z.id === y.id)); });
  if (l.len > 1 && !days.some((d) => runs(d).length)) return `It's a double period, and ${g.name} doesn't have two periods in a row left.`;
  const people = l.teachers.map((t) => k.teacher.get(t)!).filter(Boolean);
  const spots = days.flatMap((d) => runs(d).map((x) => ({ d, x })));
  if (!spots.length) return `${g.name} has no open periods left.`;
  const names = [...new Set(spots.map(({ x }) => x.name))];
  const when = names.length > 3 ? `${names.length} different periods` : names.length < 3 ? names.join(" and ") : `${names[0]}, ${names[1]} and ${names[2]}`;
  const busy = spots.every(({ d, x }) => people.some((t) => busyWith(s, t, d, slotsOf(s, { slot: x.id, len: l.len })[l.len - 1]) || busyWith(s, t, d, x)));
  return `${g.name} is still open in ${when}, but ${people.map((t) => t.name).join(" or ")} ${busy ? "is busy then" : "needs that time for lunch, planning or another class"}.`;
}
