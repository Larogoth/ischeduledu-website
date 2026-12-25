import { codesIn, gradeOf, newTeacher, subjectIn } from "./read";
import { subjectNamed } from "./edit";
import type { School, Teacher } from "./types";

// A staff list, pasted. "Ortiz, Math, 5th and 6th, Room 205", one person to a line.

const ROOM = /\b(?:rm|room)\.?\s*#?\s*([\w-]+)/i, BARE = /^#?\d{2,4}[A-Z]?$/i;
/** Grades named in words: "5th & 6th", "K-2", "grades 3, 4". */
function gradesIn(s: School, text: string): string[] {
  const short = (n: string) => (/^kinder/i.test(n) ? "K" : /^pre/i.test(n) ? "PK" : n);
  const at = (g: string) => s.grades.findIndex((x) => gradeOf(short(x.name)) === g.toUpperCase());
  const out = new Set<number>();
  const src = text.replace(/\bkindergarten\b/gi, "K").replace(/\bpre-?k\b/gi, "PK");
  for (const m of src.matchAll(/\b(PK|K|1[0-2]|[1-9])(?:st|nd|rd|th)?\s*(?:-|–|to|through)\s*(1[0-2]|[1-9])(?:st|nd|rd|th)?\b/gi)) {
    const [a, b] = [at(m[1]), at(m[2])];
    if (a >= 0 && b >= a) for (let i = a; i <= b; i++) out.add(i);
  }
  for (const m of src.matchAll(/\b(PK|K|1[0-2]|[1-9])(?:st|nd|rd|th)?\b(?!\d)/gi)) { const i = at(m[1]); if (i >= 0) out.add(i); }
  return [...out].sort((a, b) => a - b).map((i) => s.grades[i].id);
}

export interface Line { name: string; room: string; subjects: { name: string; special: boolean }[]; grades: string[]; own: string | null }
export function readPeople(s: School, text: string): Line[] {
  return text.split(/\r?\n/).flatMap((row): Line[] => {
    const parts = row.split(row.includes("\t") ? "\t" : /[,;]/).map((x) => x.trim());
    const name = parts[0] ?? "";
    if (!/[a-z]{2}/i.test(name) || (/^(teacher|name|staff)s?$/i.test(name))) return [];
    let rest = parts.slice(1).filter(Boolean);
    let room = "";
    rest = rest.flatMap((x) => { const m = ROOM.exec(x); if (m) { room = m[1]; return [x.replace(ROOM, "").trim()].filter(Boolean); } if (!room && BARE.test(x) && x.replace(/\D/g, "").length > 1) { room = x.replace("#", ""); return []; } return [x]; });
    let words = rest.join(" , ");
    const own = codesIn(words).codes.map((c) => s.groups.find((g) => g.name.toLowerCase() === c.toLowerCase())).find(Boolean) ?? null;
    if (own) words = codesIn(words).rest;
    const subjects: Line["subjects"] = [];
    for (let m = subjectIn(words); m && subjects.length < 8; m = subjectIn(words)) { if (!subjects.some((x) => x.name === m!.name)) subjects.push({ name: m.name, special: m.special }); words = m.rest; }
    // A word that's already one of the school's subjects counts, even an unusual one.
    for (const x of s.subjects) if (words.toLowerCase().includes(x.name.toLowerCase()) && !subjects.some((y) => y.name === x.name)) subjects.push({ name: x.name, special: x.special });
    const grades = [...new Set([...(own ? [own.grade] : []), ...gradesIn(s, words)])];
    return [{ name, room, subjects, grades, own: own?.id ?? null }];
  });
}
/** Adds everyone who isn't here yet, and fills in blanks for those who are. */
export function addPeople(s: School, lines: Line[]): School {
  let next = s;
  for (const x of lines) {
    const ids: string[] = [];
    for (const y of x.subjects) { const r = subjectNamed(next, y.name, y.special); next = r.school; ids.push(r.id); }
    // With a class of their own and no subjects named, they teach that grade's subjects.
    const own = x.own ? next.grades.find((g) => g.id === next.groups.find((y) => y.id === x.own)?.grade) : null;
    const subjects = ids.length || !own ? ids : [...new Set(own.needs.map((n) => n.subject))];
    const old = next.teachers.find((t) => t.name.toLowerCase() === x.name.toLowerCase());
    const p: Partial<Teacher> = { ...(x.room ? { room: x.room } : {}), ...(subjects.length ? { subjects } : {}), ...(x.grades.length ? { grades: x.grades } : {}), ...(x.own ? { own: x.own } : {}) };
    next = { ...next, teachers: old ? next.teachers.map((t) => (t === old ? { ...t, ...p } : t)) : [...next.teachers, newTeacher(x.name, p)] };
  }
  return next;
}
export const gradeWord = (s: School, id: string) => { const n = s.grades.find((g) => g.id === id)?.name ?? ""; return n.replace(/ grade$/i, "").replace(/^kindergarten$/i, "K"); };
