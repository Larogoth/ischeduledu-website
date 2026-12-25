import { pack, unpack } from "../../../app/src/engine/staff";
import { cleanSchool } from "./clean";
import type { School } from "./types";

// The whole school in one link or file, so someone can help with it on their own device.

/** The same school with the shortest ids there are. A link has room for only so much. */
function small(s: School): School {
  const maps = new Map<string, Map<string, string>>();
  const id = (kind: string) => (x: string) => {
    const m = maps.get(kind) ?? new Map<string, string>();
    maps.set(kind, m);
    if (!m.has(x)) m.set(x, m.size.toString(36));
    return m.get(x)!;
  };
  const [slot, bell, grade, group, subject, teacher, lesson] = ["p", "b", "g", "c", "s", "t", "l"].map(id);
  const or = (f: (x: string) => string, x: string | null) => (x === null ? null : f(x));
  return {
    ...s,
    bells: s.bells.map((b) => ({ ...b, id: bell(b.id), slots: b.slots.map((x) => ({ ...x, id: slot(x.id) })) })),
    grades: s.grades.map((g) => ({ ...g, id: grade(g.id), bell: bell(g.bell), lunch: or(slot, g.lunch), needs: g.needs.map((n, i) => ({ ...n, id: i.toString(36), subject: subject(n.subject), only: n.only.map(group) })), specials: { ...g.specials, slots: g.specials.slots.map((x) => or(slot, x)), from: g.specials.from.map(subject) } })),
    groups: s.groups.map((g) => ({ ...g, id: group(g.id), grade: grade(g.grade) })),
    subjects: s.subjects.map((x) => ({ ...x, id: subject(x.id) })),
    teachers: s.teachers.map((t) => ({ ...t, id: teacher(t.id), subjects: t.subjects.map(subject), grades: t.grades.map(grade), own: or(group, t.own), lunch: or(slot, t.lunch), away: t.away.map((a) => { const [x, d] = a.split("@"); return d === undefined ? slot(x) : `${slot(x)}@${d}`; }), helps: t.helps.map((h) => ({ group: group(h.group), subject: subject(h.subject) })) })),
    lessons: s.lessons.map((l) => ({ ...l, id: lesson(l.id), subject: l.subject && subject(l.subject), groups: l.groups.map(group), teachers: l.teachers.map(teacher), slot: or(slot, l.slot) })),
    duties: s.duties.map((d, i) => ({ ...d, id: `d${i}`, who: d.who.map((w) => w.map(teacher)) })),
    specialDays: s.specialDays.map((d, i) => ({ ...d, id: `x${i}`, skip: d.skip.map(slot), set: Object.fromEntries(Object.entries(d.set).map(([x, v]) => [slot(x), v])) })),
  };
}

export const encodeCopy = (s: School) => `copy=${pack(small(s))}`;
export const isCopy = (text: string) => /(^|[?&#\s])copy=[\w-]/.test(text);
/** link: the staff link made on this device, so it can still be updated from another one. */
export const toFile = (s: School, link: unknown = null) => JSON.stringify({ app: "iSchedulEDU School", school: s, ...(link ? { link } : {}) });
export function linkIn(text: string): unknown {
  try { return /^\s*\{/.test(text) ? JSON.parse(text).link ?? null : null; } catch { return null; }
}
/** A link, or what was in a backup file. */
export function readCopy(text: string): School {
  let raw: unknown;
  if (/^\s*\{/.test(text)) {
    try { raw = JSON.parse(text); } catch { throw new Error("That file is damaged."); }
    const file = raw as { app?: string; school?: unknown };
    if (file.app !== "iSchedulEDU School" || !file.school) throw new Error("That isn't a backup from the school schedule maker.");
    raw = file.school;
  } else {
    if (!isCopy(text)) throw new Error("That isn't a copy of a school schedule. The link should have copy= in it.");
    raw = unpack(/(?:^|[?&#\s])copy=([\w-]+)/.exec(text)![1]);
  }
  if (!raw || typeof raw !== "object" || !("bells" in raw)) throw new Error("There's no school in that.");
  return cleanSchool(raw);
}
