import { inOrder } from "../../../app/src/engine/duty";
import { formatRange } from "../../../app/src/engine/time";
import { PALETTE, type Block, type Schedule } from "../../../app/src/engine/types";
import { freeSlots, lunchOf } from "./review";
import {
  classSlots, count, dayNames, groupsIn, has, isAway, look, lunchSlot, overlap, shortDays, slotsOf, spanOf,
  type Bell, type Group, type Lesson, type School, type Slot, type Teacher,
} from "./types";

// One person's or one class's day, and the big board made of them. The screen, the poster, the
// spreadsheet copy and the links to teachers all come from here, so they always say the same thing.

export interface Part {
  start: number;
  end: number;
  kind: "class" | "planning" | "lunch" | "fixed" | "nothing";
  name: string;
  /** Who else: the class's teacher, or a co-teacher. */
  who: string;
  lesson?: Lesson;
}

/** The bell schedule someone mostly keeps. */
export function bellOf(s: School, t: Teacher): Bell | undefined {
  const k = look(s);
  const tally = new Map<string, number>();
  for (const l of s.lessons) if (l.slot && l.teachers.includes(t.id)) { const b = k.slot.get(l.slot)?.bell; if (b) tally.set(b, (tally.get(b) ?? 0) + count(l.days) * l.len); }
  const most = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? s.grades.find((g) => t.grades.includes(g.id))?.bell;
  return k.bell.get(most ?? "") ?? s.bells[0];
}

const names = (s: School, ids: string[]) => ids.map((id) => look(s).teacher.get(id)?.name).filter(Boolean).join(" and ");
const sort = (parts: Part[]) => parts.sort((a, b) => a.start - b.start || a.end - b.end);

export function teacherDay(s: School, t: Teacher, day: number): Part[] {
  const k = look(s);
  const mine = s.lessons.filter((l) => l.slot && k.slot.has(l.slot) && l.teachers.includes(t.id));
  const parts: Part[] = mine.filter((l) => has(l.days, day)).map((l) => ({
    ...spanOf(s, l)!, kind: "class", lesson: l,
    name: [l.groups.map((g) => k.group.get(g)?.name).join(" + "), k.subject.get(l.subject)?.name].filter(Boolean).join(" ") || l.label || "Class",
    who: l.teachers.length > 1 ? `with ${names(s, l.teachers.filter((x) => x !== t.id))}` : "",
  }));
  const add = (x: Slot, kind: Part["kind"], name: string) => { if (!parts.some((p) => overlap(p, x))) parts.push({ start: x.start, end: x.end, kind, name, who: "" }); };
  const here = s.bells.some((b) => b.slots.some((x) => x.kind === "class" && !isAway(t, x.id, day)));
  if (!here) return [];
  const lunch = lunchOf(s, t, day, mine).slot;
  if (lunch) add(lunch, "lunch", "Lunch");
  for (const x of freeSlots(s, t, day, mine)) add(x, "planning", "Planning");
  for (const x of bellOf(s, t)?.slots ?? []) if (x.kind === "fixed" && !isAway(t, x.id, day)) add(x, "fixed", x.name);
  return sort(parts);
}

export function classDay(s: School, g: Group, day: number): Part[] {
  const k = look(s);
  const grade = k.grade.get(g.grade);
  if (!grade) return [];
  const parts: Part[] = s.lessons.filter((l) => l.slot && k.slot.has(l.slot) && l.groups.includes(g.id) && has(l.days, day)).map((l) => ({
    ...spanOf(s, l)!, kind: "class", lesson: l, name: k.subject.get(l.subject)?.name || l.label || "Class", who: names(s, l.teachers) || "No teacher",
  }));
  const add = (x: Slot, kind: Part["kind"], name: string) => { if (!parts.some((p) => overlap(p, x))) parts.push({ start: x.start, end: x.end, kind, name, who: "" }); };
  const lunch = lunchSlot(s, grade);
  if (lunch) add(lunch, "lunch", "Lunch");
  for (const x of k.bell.get(grade.bell)?.slots ?? []) if (x.kind === "fixed") add(x, "fixed", x.name);
  for (const x of classSlots(s, grade)) add(x, "nothing", "");
  return sort(parts);
}

// ---- the board ----

export interface Placed { part: Part; col: number; span: number; /** Its own times, when they aren't the column's. */ time: string }
export interface BoardRow { id: string; name: string; note: string; cells: Placed[]; group?: Group; teacher?: Teacher }
export interface Section { id: string; title: string; columns: Slot[]; rows: BoardRow[] }

/** Which columns a part fills. Someone who works with two sets of bell times goes in the closest ones. */
function place(columns: Slot[], part: Part): Placed {
  const exact = columns.findIndex((c) => c.start === part.start);
  const last = columns.findIndex((c) => c.end === part.end);
  if (exact >= 0 && last >= exact) return { part, col: exact, span: last - exact + 1, time: "" };
  const shared = (c: Slot) => Math.min(c.end, part.end) - Math.max(c.start, part.start);
  let col = 0;
  columns.forEach((c, i) => { if (shared(c) > shared(columns[col])) col = i; });
  return { part, col, span: 1, time: formatRange(part.start, part.end) };
}

export function board(s: School, by: "teacher" | "class", day: number): Section[] {
  const k = look(s);
  const many = s.bells.length > 1;
  if (by === "class") {
    return s.bells.flatMap((b): Section[] => {
      const rows = s.grades.filter((g) => g.bell === b.id).flatMap((grade) => groupsIn(s, grade.id).map((g): BoardRow => ({ id: g.id, name: g.name, note: "", group: g, cells: classDay(s, g, day).map((p) => place(b.slots, p)) })));
      return rows.length ? [{ id: b.id, title: many ? b.name : "", columns: b.slots, rows }] : [];
    });
  }
  return s.bells.flatMap((b): Section[] => {
    const rows = s.teachers.filter((t) => bellOf(s, t)?.id === b.id).map((t): BoardRow => ({
      id: t.id, name: t.name, teacher: t, cells: teacherDay(s, t, day).map((p) => place(b.slots, p)),
      note: t.own ? k.group.get(t.own)?.name ?? "" : [...new Set(t.subjects)].map((x) => k.subject.get(x)?.name).filter(Boolean).slice(0, 2).join(", "),
    }));
    return rows.length ? [{ id: b.id, title: many ? b.name : "", columns: b.slots, rows }] : [];
  });
}

/** Days that look the same share one page. "Mon, Wed, Fri" */
export function sameDays(s: School, key: (day: number) => string): { days: number[]; label: string }[] {
  const by = new Map<string, number[]>();
  for (let d = 0; d < s.days; d++) { const x = key(d); by.set(x, [...(by.get(x) ?? []), d]); }
  const short = shortDays(s), long = dayNames(s);
  return [...by.values()].map((days) => ({ days, label: days.length === s.days ? "" : days.length === 1 ? long[days[0]] : days.map((d) => short[d]).join(", ") }));
}

/** The board as a plain table, the way it would look in a spreadsheet. */
export function toTable(s: School, by: "teacher" | "class", day: number): { head: string[]; rows: { cells: string[]; colors: string[] }[]; title: string }[] {
  return board(s, by, day).map((sec) => ({
    title: sec.title,
    head: [by === "teacher" ? "Teacher" : "Class", ...sec.columns.map((c) => `${c.name}\n${formatRange(c.start, c.end)}`)],
    rows: sec.rows.map((r) => {
      const cells = sec.columns.map(() => ""), colors = sec.columns.map(() => "");
      for (const { part, col, span, time } of r.cells) for (let i = col; i < col + span; i++) {
        const text = by === "class" && part.who ? `${part.name} - ${part.who}` : part.name;
        cells[i] = [cells[i], time ? `${text} (${time})` : text].filter(Boolean).join("\n");
        colors[i] = colorOf(s, part);
      }
      return { cells: [r.name, ...cells], colors: ["", ...colors] };
    }),
  }));
}

// ---- colors ----

/** One color for each grade, all the way through. */
const GRADES = ["#FF7B6E", "#5BB8FF", "#FFCF33", "#4CC38A", "#C08BFF", "#FF9A3D", "#3FC6C9", "#FF8FC0", "#A5D64C", "#8C9BFF"];
export const gradeColor = (s: School, id: string | undefined) => { const i = s.grades.findIndex((g) => g.id === id); return i < 0 ? "#C3C8D4" : GRADES[i % GRADES.length]; };
export function colorOf(s: School, p: Part): string {
  if (p.kind !== "class") return "";
  return gradeColor(s, look(s).group.get(p.lesson?.groups[0] ?? "")?.grade);
}

// ---- into iSchedulEDU ----

const LUNCH = "#FFCF33", QUIET = "#C3C8D4";
/** One day as an iSchedulEDU schedule. Each class gets its own color, so they're easy to tell apart. */
export function asSchedule(parts: Part[], name: string, duties: { name: string; start: number; end: number }[] = []): Schedule {
  const colors = PALETTE.map((p) => p.hex).filter((c) => c !== LUNCH && c !== QUIET);
  const used = new Map<string, string>();
  const color = (n: string) => used.get(n) ?? (used.set(n, colors[used.size % colors.length]), used.get(n)!);
  const blocks: Block[] = parts.filter((p) => p.kind !== "nothing").map((p, i) => ({
    id: `b${i}`, name: p.name.slice(0, 80), start: p.start, end: p.end, alert: true, color: p.kind === "lunch" ? LUNCH : p.kind === "class" ? color(p.name) : QUIET,
  }));
  duties.forEach((d, i) => blocks.push({ id: `d${i}`, name: d.name.slice(0, 80), start: d.start, end: d.end, alert: true, color: "#FF9A3D", duty: "me" }));
  return { id: "s", name, blocks: inOrder(blocks) };
}
export const dutiesOf = (s: School, t: Teacher, day: number) => s.duties.filter((d) => d.who[day]?.includes(t.id));
export const periodsOf = (s: School, l: Lesson) => slotsOf(s, l).map((x) => x.name).join(" and ");
