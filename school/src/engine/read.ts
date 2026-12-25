import { count, has, type Bell, type Cycle, type Grade, type Group, type Lesson, type Need, type School, type Slot, type Subject, type Teacher, uid } from "./types";
import { formatTime } from "../../../app/src/engine/time";
import type { Grid } from "./sheets";

// Working out what a school's own spreadsheet says. Sheets come in every shape, so each guess is
// shown to the person, who can change it before anything is made from it.

export interface Column { name: string; start: number | null; end: number | null; kind: Slot["kind"] }
/** home: the class they keep, when the sheet says so beside their name. */
export interface Row { name: string; room: string; subject: string; section: string; home: string; cells: string[] }
export interface Reading {
  by: "teacher" | "class" | "subject";
  sideways: boolean;
  title: string;
  /** What this table is for, like "Elementary", when the sheet says. */
  label: string;
  columns: Column[];
  rows: Row[];
  /** Other tables in the same sheet with periods of their own, like the middle grades below the elementary ones. */
  also?: Reading[];
}
export const tablesOf = (r: Reading): Reading[] => [r, ...(r.also ?? [])];
export type Meaning =
  | { kind: "class"; groups: string[]; grade: string; subject: string; teacher: string; sure: boolean }
  | { kind: "planning" | "lunch" | "duty" | "nothing"; sure: boolean };

// ---- times ----

const TIME = /(?<![\d.:])(\d{1,2})[:.](\d{2})(?!\d)(?::\d{2})?\s*(?:([ap])\.?m?\b\.?)?/gi;
/** "8:00-8:50", "12:55 to 1:45", "7:55AM". School hours: 1:00 with no AM or PM is after lunch. */
export function timesIn(text: string): number[] {
  return [...text.matchAll(TIME)].flatMap((m) => {
    let h = +m[1];
    if (h < 1 || h > 23 || +m[2] > 59) return [];
    const half = m[3]?.toLowerCase();
    if (half === "p" && h < 12) h += 12;
    else if (half === "a" && h === 12) h = 0;
    else if (!half && h < 7) h += 12;
    return [h * 60 + +m[2]];
  });
}
const noTimes = (s: string) => s.replace(new RegExp(`\\(?\\s*(${TIME.source})(\\s*(-|–|—|to|until)\\s*(${TIME.source}))?\\s*\\)?`, "gi"), " ").replace(/\s+/g, " ").trim();

// ---- words ----

const LETTERY = /[a-z]/i;
const PERIOD = /^(\d{1,2}(st|nd|rd|th)?|[1-9](st|nd|rd|th)?\s*(period|pd|per|block|hour|hr)\.?|(period|pd|per|block|hour|hr)\.?\s*#?\s*([0-9]{1,2}|[a-h])|[pb]\.?\s*#?\s*[0-9]{1,2})$/i;
const PART = /\b(home ?room|hr|advisory|lunch|recess|planning|breakfast|arrival|dismissal|specials?|electives?|related arts|encore|exploratory|enrichment|intervention|win|rti|morning (meeting|work)|pack ?up|bus)\b/i;
const FIXED = /^hr$|\b(home ?room|advisory|recess|breakfast|arrival|dismissal|morning (meeting|work)|pack ?up|announcements)\b/i;
const PLAN = /\b(plan(ning)?|prep(aration)?|conf(erence)?|plc|free|off|team (time|meeting))\b/i;
const DUTY = /\b(duty|monitor(ing)?|car ?line|car ?riders?|bus(es)?)\b/i;
const NOTHING = /^[\s\-–—_./x*]*$/i;

const SUBJECTS: [RegExp, string, boolean?][] = [
  [/\b(ela|english language arts|language arts|lang\.? arts|l\.?a\.?|english|eng)\b/i, "ELA"], [/\b(reading|read|rdg|literacy|phonics)\b/i, "Reading"], [/\b(writing|write)\b/i, "Writing"],
  [/\b(pre-?algebra)\b/i, "Pre-Algebra"], [/\b(algebra( 1| i)?)\b/i, "Algebra"], [/\b(geometry)\b/i, "Geometry"], [/\b(math(ematics|s)?|mth)\b/i, "Math"],
  [/\b(computer science|coding)\b/i, "Computer Science", true], [/\b(science|sci|biology|physical science)\b/i, "Science"],
  [/\b(social studies|soc\.? ?st(udies)?\.?|s\.?s\.?|history|geography|civics)\b/i, "Social Studies"],
  [/\b(physical education|p\.?e\.?|phys\.? ?ed\.?|gym)\b/i, "PE", true], [/\b(health)\b/i, "Health", true], [/\b(art|visual arts?)\b/i, "Art", true], [/\b(music|general music)\b/i, "Music", true],
  [/\b(band)\b/i, "Band", true], [/\b(chorus|choir)\b/i, "Chorus", true], [/\b(orchestra|strings)\b/i, "Orchestra", true], [/\b(drama|theat(er|re))\b/i, "Drama", true],
  [/\b(library|media)\b/i, "Library", true], [/\b(stem|steam|stem lab)\b/i, "STEM", true], [/\b(computers?|comp\.? lab|technology|tech)\b/i, "Technology", true],
  [/\b(spanish|french|world language|foreign language)\b/i, "Spanish", true], [/\b(guidance|counsel(ing|or)|sel)\b/i, "Guidance", true], [/\b(ag|agriculture)\b/i, "Agriculture", true],
  [/\b(related arts|electives?|specials?|encore|exploratory|rotation)\b/i, "Specials", true],
  [/\b(win|w\.i\.n\.?)\b/i, "WIN"], [/\b(rti|mtss|intervention|enrichment|small groups?|remediation|flex)\b/i, "Intervention"], [/\b(study hall|study skills)\b/i, "Study Hall"], [/\b(advisory)\b/i, "Advisory"],
];
/** The subject a cell names, and what's left without it. */
export function subjectIn(text: string): { name: string; special: boolean; rest: string } | null {
  for (const [re, name, special = false] of SUBJECTS) {
    const m = re.exec(text);
    if (!m) continue;
    // Keep the school's own word when it's a full one: "History" stays "History".
    const word = m[0].replace(/\.$/, "");
    const own = word.length > 4 && !/^(lang|soc|phys|comp)/i.test(word) ? word.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/(?<=[A-Z])[A-Z]+/g, (c) => c.toLowerCase()) : name;
    return { name: own, special, rest: `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.trim() };
  }
  return null;
}

const NTH = "(?:st|nd|rd|th)?";
const CODES = [
  new RegExp(`\\b(PK|K|[1-9]|1[0-2])${NTH}(?: grade)?\\s*[-.]?\\s*([A-H])\\b(?!\\s*days?\\b)`, "g"),
  new RegExp(`\\b([1-9]|1[0-2]|K)\\s*[-.]\\s*([1-9])\\b`, "g"),
];
/** Classes named in a cell: "5A", "6-B", "7th C", "5A/5B". */
export function codesIn(text: string): { codes: string[]; rest: string } {
  const src = text.replace(/\b(rm|room)\.?\s*#?\s*\w+/gi, " ");
  for (const [i, re] of CODES.entries()) {
    const codes = [...src.matchAll(re)].map((m) => (i ? `${m[1]}-${m[2]}` : `${m[1]}${m[2]}`.toUpperCase()));
    if (codes.length) {
      // "5A/B" means 5A and 5B
      const more = i ? [] : [...src.matchAll(/\b(PK|K|[1-9])\s*([A-H])((?:\s*[/&,+]\s*[A-H]\b)+)/g)].flatMap((m) => [...m[3].matchAll(/[A-H]/g)].map((x) => `${m[1]}${x[0]}`));
      return { codes: [...new Set([...codes, ...more])], rest: src.replace(re, " ").replace(/[/&,+]\s*[A-H]\b/g, " ").replace(/\s+/g, " ").trim() };
    }
  }
  return { codes: [], rest: src.replace(/\s+/g, " ").trim() };
}
export const gradeOf = (code: string) => /^(PK|K|1[0-2]|[1-9])/i.exec(code)?.[1].toUpperCase() ?? "";
const gradeIn = (text: string) => {
  const m = /\b(PK|pre-?k)\b/i.exec(text) ? "PK" : /\b(kindergarten|kinder)\b/i.test(text) || /(^|\s)K($|\s)/.test(text) ? "K" : /\b([1-9]|1[0-2])(?:st|nd|rd|th)\b/i.exec(text)?.[1] ?? /\b(?:grade|gr\.?)\s*([1-9]|1[0-2])\b/i.exec(text)?.[1] ?? /^([1-9])\s+[a-z]/i.exec(text)?.[1];
  return m ?? "";
};
export const gradeName = (g: string) => (g === "K" ? "Kindergarten" : g === "PK" ? "Pre-K" : /^\d+$/.test(g) ? `${g}${g === "1" ? "st" : g === "2" ? "nd" : g === "3" ? "rd" : "th"} Grade` : g);

const clean = (s: string) => s.replace(/^[\s\-–—:,/|()]+|[\s\-–—:,/|(]+$/g, "").replace(/\s+/g, " ");
/** "Mrs. Smith" and "Smith, Jane" are both Smith to the rest of the school. */
export const surname = (s: string) => {
  const bare = s.replace(/\b(mr|mrs|ms|miss|mx|dr|coach)\b\.?/gi, " ").replace(/['’]s\b/g, "").replace(/\bclass\b/gi, " ").trim();
  return (bare.includes(",") ? bare.split(",")[0] : bare.split(/\s+/).pop() ?? "").trim().toLowerCase();
};

// ---- the shape of the sheet ----

const looksPeriod = (c: string) => (timesIn(c).length ? 2 : PERIOD.test(noTimes(c)) ? 1.5 : PART.test(c) && c.length < 28 ? 0.6 : 0);
const flip = (g: Grid): Grid => (g[0] ?? []).map((_, x) => g.map((r) => r[x] ?? ""));

function header(g: Grid): { row: number; score: number } {
  let best = { row: -1, score: 0 };
  g.slice(0, 15).forEach((r, row) => {
    // A name merged over two columns counts once.
    const cells = r.filter((c, x) => looksPeriod(c) && c !== r[x - 1]);
    const strong = cells.filter((c) => looksPeriod(c) >= 1.5);
    const kinds = new Set(strong).size, words = new Set(cells.filter((c) => looksPeriod(c) < 1.5)).size;
    // Every period is named once. A list of grades or a column of "Homeroom" repeats itself.
    const score = kinds * 1.5 * (strong.length ? (kinds / strong.length) ** 2 : 1) + Math.min(words, 3) * 0.6 - row * 0.15;
    if (kinds + words >= 2 && score > best.score) best = { row, score };
  });
  return best;
}
const CLASSY = new RegExp(`^(home ?room\\s*)?(PK|K|[1-9]|1[0-2])${NTH}\\s*(grade)?\\s*[-.]?\\s*([A-H]|[1-9])?$|^(1[0-2]|[1-9])0[1-9]$`, "i");
const HEADING = /\b(teachers?|names?|staff|class(es)?|grades?|periods?|time|elementary|middle|primary|intermediate|upper|lower|school|team|k-?\d|\d-\d)\b/i;

/** A row that names the periods. A person's row can hold "1st, 3rd, 2nd" too, when they see whole grades. */
function isHead(r: string[]): boolean {
  const strong = r.filter((c, x) => looksPeriod(c) >= 1.5 && c !== r[x - 1]), others = r.slice(1).filter((c) => c && looksPeriod(c) < 0.6);
  if (new Set(strong).size < 3 || others.length > strong.length / 2) return false;
  if (strong.filter((c) => timesIn(c).length).length >= 3) return true;
  const n = strong.map((c) => +(/\d+/.exec(c)?.[0] ?? c.trim().toUpperCase().charCodeAt(c.trim().length - 1)));
  return n.every((x, i) => !i || x > n[i - 1]) && (!r[0] || looksPeriod(r[0]) > 0 || HEADING.test(r[0]));
}
const alone = (r?: string[]) => !!r && new Set(r.filter(Boolean)).size === 1;

/** Tables side by side, with an empty column between them. */
function panes(g: Grid): Grid[] {
  const wide = g[0].length, out: Grid[] = [];
  for (let x = 0, from = 0; x <= wide; x++) {
    if (x < wide && g.some((r) => r[x])) continue;
    if (x > from) out.push(g.map((r) => r.slice(from, x)));
    from = x + 1;
  }
  return out.length > 1 && out.every((p) => readTable(p, false)) ? out : [g];
}
/** Tables one below the other, each starting at the title over its periods. */
function stacks(g: Grid): Grid[] {
  const heads = g.flatMap((r, y) => (isHead(r) && !(y && isHead(g[y - 1])) ? [y] : []));
  if (heads.length < 2) return [g];
  const starts = heads.map((y, i) => { let from = y; while (i && y - from < 2 && alone(g[from - 1])) from--; return i ? from : 0; });
  return starts.map((from, i) => g.slice(from, starts[i + 1]));
}

export function readGrid(grid: Grid, sidewaysWanted?: boolean): Reading | null {
  if (!grid.length) return null;
  const up = header(grid), side = header(flip(grid));
  const sideways = sidewaysWanted ?? side.score > up.score;
  const parts: Reading[] = [];
  for (const t of panes(sideways ? flip(grid) : grid).flatMap(stacks).map((x) => readTable(x, sideways))) {
    if (!t) continue;
    // The same periods again only start the next group of rows.
    const same = parts.find((x) => x.by === t.by && x.columns.length === t.columns.length && x.columns.every((c, j) => c.name === t.columns[j].name && c.start === t.columns[j].start));
    if (same) same.rows.push(...t.rows); else parts.push(t);
  }
  return parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0] ?? null;
}

const HOME = /^\s*(home ?room|hr|class|section|home ?base)\b/i, ROOM = /^\s*(rooms?|rm|room ?#|#)\.?\s*$/i, SUB = /^\s*(class(es)?|course|subject|section|teacher|grade|rooms?|rm|room ?#|#)\.?\s*$/i;
function readTable(g: Grid, sideways: boolean): Reading | null {
  const top = header(g).row;
  if (top < 0) return null;
  // The names and the times of the periods may be in two rows.
  const rows = [top];
  for (const next of [top + 1, top - 1]) {
    const r = g[next];
    if (r && r.filter((c, i) => c && looksPeriod(c) >= 1.5 && looksPeriod(g[top][i])).length >= 2) { rows.push(next); break; }
  }
  rows.sort((a, b) => a - b);
  const wide = g[0].length;
  const heads = Array.from({ length: wide }, (_, x) => [...new Set(rows.map((y) => g[y][x]).filter(Boolean))].join("\n"));
  let body = g.slice(rows[rows.length - 1] + 1);
  // "Class" and "Room" under each period
  const under = body[0]?.filter(Boolean) ?? [], sub = under.length > 1 && under.every((c) => SUB.test(c)) ? body[0] : null;
  if (sub) body = body.slice(1);
  // "Homeroom" beside the names may hold the class each teacher keeps. It isn't a period unless it has a time.
  const filled = (x: number) => body.map((r) => r[x] ?? "").filter(Boolean);
  const timed = heads.filter((h) => timesIn(h).length).length > 1;
  const codes = (x: number) => { const list = filled(x); return list.length > 0 && list.filter((c) => CLASSY.test(c)).length > list.length * 0.7; };
  const home = heads.findIndex((h, x) => x > 0 && HOME.test(h) && codes(x));
  const beside = home > 0 && timed && !timesIn(heads[home]).length;
  // The corner may say "Homeroom" or "Class". Names always come before the first period.
  const first = heads.findIndex((h, x) => x > 0 && looksPeriod(h) > 0 && !(beside && x === home));
  if (first < 1) return null;
  const left = heads.slice(0, first);
  const find = (re: RegExp) => left.findIndex((h, x) => re.test(h) && x !== home);
  const room = find(/\b(room|rm)\b/i), subject = find(/\b(subject|dept|department|content|position)\b/i);
  let gradeCol = find(/\bgrades?\b/i);
  // The names are in the column with the most different words.
  const variety = left.map((h, x) => (x === room || x === subject || (beside && x === home) ? -1 : new Set(body.map((r) => r[x]).filter((c) => LETTERY.test(c) || CLASSY.test(c))).size + (/\b(teacher|name|staff|class)\b/i.test(h) ? 100 : 0)));
  const name = variety.indexOf(Math.max(...variety));
  if (gradeCol === name) gradeCol = -1;
  // A period's name can be over two or three columns. Their words go together, and rooms are set aside.
  const use: { h: string; xs: number[] }[] = [], rooms: number[] = [];
  for (let x = first; x < wide; x++) {
    const h = heads[x], was = use[use.length - 1];
    if (!h || /\b(notes?|room|total|email)\b/i.test(h)) continue;
    if (sub && ROOM.test(sub[x])) rooms.push(x);
    else if (was?.h === h && (sub || was.xs[was.xs.length - 1] === x - 1)) was.xs.push(x);
    else use.push({ h, xs: [x] });
  }
  const out: Row[] = [];
  let section = "";
  for (const r of body) {
    const cells = use.map(({ xs }) => [...new Set(xs.map((x) => r[x] ?? "").filter(Boolean))].join(" "));
    const who = r[name] ?? "";
    const some = cells.filter(Boolean);
    if (isHead(r)) continue; // the header again, for the next group of rows
    if (!some.length || (who && some.every((c) => c === who))) { const title = who || r.find(Boolean) || ""; if (title && !some.some((c) => c !== who)) section = title; continue; }
    const before = out[out.length - 1];
    if (!who) { if (before) before.cells = before.cells.map((c, i) => (c && cells[i] && c !== cells[i] ? `${c}\n${cells[i]}` : c || cells[i])); continue; }
    // One row for the class and one below for the subject, both under a merged name
    if (before?.name === who) { before.cells = before.cells.map((c, i) => (c && cells[i] && c !== cells[i] ? `${c}\n${cells[i]}` : c || cells[i])); continue; }
    // "Adams KA" is Adams, who keeps KA.
    const plain = who.replace(/\n/g, " "), inside = CLASSY.test(plain.trim()) ? null : codesIn(plain), label = inside?.codes.length === 1 ? clean(inside.rest.replace(/\(\s*\)/g, " ")) : "";
    out.push({ name: label || plain, home: home > 0 ? codesIn(r[home]).codes[0] ?? r[home] : label ? inside!.codes[0] : "", room: room >= 0 ? r[room] : rooms.map((x) => r[x]).find(Boolean) ?? "", subject: subject >= 0 ? r[subject] : "", section: gradeCol >= 0 ? r[gradeCol] : section, cells });
  }
  // Days down the side is one person's own week, not a school.
  if (!out.length || out.filter((r) => daysAt(r.name)?.rest === "").length > out.length / 2) return null;
  const columns = use.map(({ h }, i): Column => {
    const [start = null, end = null] = timesIn(h);
    const label = clean(noTimes(h.replace(/\n/g, " ")));
    const classes = out.some((r) => codesIn(r.cells[i]).codes.length || (subjectIn(r.cells[i]) && !PLAN.test(r.cells[i])));
    if (home > 0 && use[i].xs[0] === home) return { name: label, start, end, kind: "fixed" };
    return { name: label || (start === null ? `Period ${i + 1}` : ""), start, end, kind: /\blunch\b/i.test(label) && !classes ? "lunch" : FIXED.test(label) && !classes ? "fixed" : "class" };
  });
  // With only start times, a period lasts until the next one.
  columns.forEach((c, i) => { if (c.start !== null && c.end === null && (columns[i + 1]?.start ?? 0) > c.start) c.end = columns[i + 1].start; });
  const last = columns[columns.length - 1], before = columns[columns.length - 2];
  if (last.start !== null && last.end === null && before?.start !== null && before?.end) last.end = last.start + before.end - before.start;
  // A row for every 15 minutes: times when nobody changes are one period.
  if (columns.length > 9 && columns.filter((c) => c.start !== null && c.end !== null && c.end - c.start <= 30).length > columns.length * 0.7) {
    for (let i = columns.length - 1; i > 0; i--) {
      if (columns[i].kind !== columns[i - 1].kind || columns[i].name || out.some((r) => r.cells[i] !== r.cells[i - 1]) || !out.some((r) => r.cells[i])) continue;
      columns[i - 1].end = columns[i].end;
      columns.splice(i, 1);
      for (const r of out) r.cells.splice(i, 1);
    }
    for (const c of columns) if (!c.name && c.start !== null) c.name = formatTime(c.start, false).replace(/ [AP]M$/, "");
  }
  let n = 0;
  for (const c of columns) { if (c.kind === "class") n++; if (!c.name) c.name = `Period ${n}`; if (/^\d{1,2}$/.test(c.name)) c.name = `Period ${c.name}`; if (/^hr$/i.test(c.name)) c.name = "Homeroom"; }
  const classy = out.filter((r) => CLASSY.test(r.name.trim())).length;
  const title = sideways ? "" : g.slice(0, rows[0]).flat().find((c) => LETTERY.test(c)) ?? "";
  const label = sideways ? "" : HEADING.test(heads[0]) && !/\b(teacher|name|staff|class|period|time)/i.test(heads[0]) ? heads[0] : g.slice(0, rows[0]).filter(alone).pop()?.find(Boolean) ?? "";
  // "Math" down the side with "Smith 5A" in the cells
  const all = out.flatMap((r) => r.cells).filter((c) => codesIn(c).codes.length), named = all.filter((c) => /[a-z]{3}/i.test(codesIn(c).rest) && !subjectIn(codesIn(c).rest));
  const subjects = out.filter((r) => subjectIn(r.name)?.rest === "").length > out.length / 2 && named.length > all.length / 2;
  return { by: classy > out.length / 2 ? "class" : subjects ? "subject" : "teacher", sideways, title, label, columns, rows: out };
}

// ---- what a cell means ----

export function meaningOf(text: string, by: Reading["by"], names: Set<string>, numbers = false): Meaning {
  const one = noTimes(text.replace(/\n/g, " "));
  if (NOTHING.test(one)) return { kind: "nothing", sure: true };
  if (DUTY.test(one)) return { kind: "duty", sure: true };
  if (/\blunch\b/i.test(one)) return { kind: "lunch", sure: true };
  let { codes, rest } = codesIn(one);
  if (numbers && !codes.length) { codes = one.match(NUMBER) ?? []; rest = one.replace(NUMBER, " ").trim(); }
  const subject = by === "subject" ? null : subjectIn(rest);
  if (!codes.length && !subject && PLAN.test(one)) return { kind: "planning", sure: true };
  const grade = codes.length ? gradeOf(codes[0]) : gradeIn(one);
  const left = clean((subject?.rest ?? rest).replace(/\b\d{1,2}(st|nd|rd|th)\b|\bgrades?\b|\bgr\b/gi, " "));
  if (by === "subject" && (codes.length || left)) return { kind: "class", groups: codes, grade, subject: "", teacher: left.replace(/[()]/g, "").trim(), sure: codes.length > 0 };
  if (by === "class") {
    const person = left.replace(/[()]/g, "").trim();
    return { kind: "class", groups: [], grade: "", subject: subject?.name ?? "", teacher: person, sure: !!subject };
  }
  // Specials teachers often list whose class it is: "Adams" or "Mrs. Adams' class".
  const whose = !codes.length && left && names.has(surname(left)) ? [`@${surname(left)}`] : [];
  const groups = codes.length ? codes : whose;
  return { kind: "class", groups, grade, subject: subject?.name ?? (groups.length ? "" : left), teacher: "", sure: groups.length > 0 || !!subject };
}

const NUMBER = /\b(1[0-2]|[1-9])0[1-9]\b/g;
/** Whether 501 is a class. A room stays with one teacher, and a class goes from one to the next. */
function numbered(all: Reading[]): boolean {
  const seen = new Map<string, Set<string>>();
  for (const r of all) for (const row of r.rows) for (const c of row.cells) {
    if (codesIn(c).codes.length) return false;
    for (const n of c.replace(/\b(rm|room)\.?\s*#?\s*\w+/gi, " ").match(NUMBER) ?? []) seen.set(n, (seen.get(n) ?? new Set()).add(row.name));
  }
  return seen.size > 1 && [...seen.values()].filter((x) => x.size > 1).length >= seen.size / 2;
}

export interface Cell { text: string; by: Reading["by"]; times: number; meaning: Meaning }
/** Every different thing written in the sheet, the unsure ones first. */
export function cellsOf(readings: Reading[]): Cell[] {
  const all = readings.flatMap(tablesOf);
  const names = new Set(all.flatMap((r) => (r.by === "teacher" ? r.rows.map((x) => surname(x.name)) : [])));
  const seen = new Map<string, Cell>();
  const numbers = numbered(all);
  for (const r of all) for (const row of r.rows) row.cells.forEach((text, i) => {
    if (NOTHING.test(text) || r.columns[i].kind !== "class") return;
    const old = seen.get(text);
    if (old) old.times++; else seen.set(text, { text, by: r.by, times: 1, meaning: meaningOf(text, r.by, names, numbers) });
  });
  return [...seen.values()].sort((a, b) => +a.meaning.sure - +b.meaning.sure || b.times - a.times);
}

// ---- a table for each day ----

const DAY = /^\s*(?:(mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri)(?:days?)?\b\.?|([ab])[ -]?days?\b|day ([ab12])\b)\s*/i;
/** The days a title starts with: "Monday", "Mon, Wed, Fri" or "A Day". */
function daysAt(title: string): { days: number[]; week: boolean; rest: string } | null {
  const days: number[] = [];
  let rest = title, week = false;
  for (let m = DAY.exec(rest); m; m = DAY.exec(rest)) {
    week = !!m[1];
    days.push(m[1] ? ["m", "tu", "w", "th", "f"].findIndex((x) => m![1].toLowerCase().startsWith(x)) : /[a1]/i.test(m[2] ?? m[3]) ? 0 : 1);
    rest = rest.slice(m[0].length).replace(/^(,|\/|&|and\b|[-–—:])\s*/i, "");
  }
  return days.length ? { days, week, rest: rest.trim() } : null;
}
const noDay = (title: string) => daysAt(title)?.rest ?? title;
type Days = { cycle: Cycle; grids: Grid[] };
const even = (g: Grid): Grid => { const wide = Math.max(0, ...g.map((r) => r.length)); return g.map((r) => Array.from({ length: wide }, (_, x) => r[x] ?? "")); };
const whole = (week: boolean, days: number[]) => new Set(days).size === (week ? 5 : 2);

/** "Monday" over one table, "Tuesday" over the next */
function titled(grid: Grid): Days | null {
  const marks = grid.flatMap((r, y) => {
    const words = [...new Set(r.filter(Boolean))], d = words.length === 1 ? daysAt(words[0]) : null;
    return d && grid.slice(y + 1, y + 4).some(isHead) ? [{ y, ...d }] : [];
  });
  if (!marks.length || marks.some((m) => m.week !== marks[0].week) || !whole(marks[0].week, marks.flatMap((m) => m.days))) return null;
  const week = marks[0].week;
  return { cycle: week ? "week" : "letters", grids: Array.from({ length: week ? 5 : 2 }, (_, day) => even(marks.flatMap((m, i) => (m.days.includes(day) ? [[m.rest], ...grid.slice(m.y + 1, marks[i + 1]?.y)] : [])))) };
}
/** Where each day is named in a row, when it names them all once. */
function daysIn(r: string[]): { x: number; day: number; week: boolean }[] {
  const out: { x: number; day: number; week: boolean }[] = [];
  r.forEach((c, x) => { const d = c ? daysAt(c) : null; if (d && !d.rest && d.days.length === 1 && out[out.length - 1]?.day !== d.days[0]) out.push({ x, day: d.days[0], week: d.week }); });
  return out.length && out[0].x > 0 && out.every((m) => m.week === out[0].week) && whole(out[0].week, out.map((m) => m.day)) && out.length === (out[0].week ? 5 : 2) ? out : [];
}
/** The days across the top, with every period below each one */
function across(grid: Grid): Days | null {
  for (let y = 0; y < Math.min(12, grid.length - 1); y++) {
    const marks = daysIn(grid[y]);
    if (!marks.length) continue;
    const wide = marks[1].x - marks[0].x;
    if (wide < 2 || marks.some((m, i) => i > 0 && m.x - marks[i - 1].x !== wide)) continue;
    if (!grid.slice(y + 1, y + 3).some((r) => marks.every((m) => r.slice(m.x, m.x + wide).filter((c) => looksPeriod(c)).length >= 2))) continue;
    return { cycle: marks[0].week ? "week" : "letters", grids: [...marks].sort((a, b) => a.day - b.day).map((m) => [grid.slice(0, y).flat().filter(Boolean).slice(0, 1), ...grid.slice(y + 1).map((r) => [...r.slice(0, marks[0].x), ...r.slice(m.x, m.x + wide)])]).map(even) };
  }
  return null;
}
/** A small week for each person: the days across the top and the periods down the side */
function pages(grid: Grid): Days | null {
  const heads = grid.flatMap((r, y) => { const m = daysIn(r); return m.length ? [{ y, m }] : []; });
  if (!heads.length) return null;
  const sets = new Map<string, { labels: string[]; people: { name: string; cells: string[][] }[] }>();
  for (const [i, { y, m }] of heads.entries()) {
    let name = "", at = y;
    for (let up = y - 1; up >= Math.max(0, y - 3, (heads[i - 1]?.y ?? -1) + 1) && !name; up--) if (alone(grid[up]) && !timesIn(grid[up].join(" ")).length) { name = grid[up].find(Boolean)!; at = up; }
    if (!name) { const corner = grid[y].slice(0, m[0].x).find(Boolean) ?? ""; if (corner && !/^(time|period|class|day)s?$/i.test(corner)) name = corner; }
    if (!name || at > y) return null;
    const labels: string[] = [], cells: string[][] = m.map(() => []);
    for (let row = y + 1; row < (heads[i + 1]?.y ?? grid.length); row++) {
      const label = [...new Set(grid[row].slice(0, m[0].x).filter(Boolean))].join("\n");
      if (!label || !looksPeriod(label.split("\n")[0]) && !timesIn(label).length) { if (labels.length > 1) break; continue; }
      labels.push(label);
      m.forEach((d, j) => cells[j].push(grid[row][d.x] ?? ""));
    }
    if (labels.length < 2) return null;
    const key = labels.join("|"), set = sets.get(key) ?? { labels, people: [] };
    set.people.push({ name, cells });
    sets.set(key, set);
  }
  const order = [...heads[0].m].map((d, j) => ({ ...d, j })).sort((a, b) => a.day - b.day);
  return { cycle: heads[0].m[0].week ? "week" : "letters", grids: order.map(({ j }) => even([...sets.values()].flatMap((x) => [["Name", ...x.labels], ...x.people.map((p) => [p.name, ...p.cells[j]]), []]))) };
}
/** One sheet that holds every day, as a sheet for each day. */
export const splitDays = (grid: Grid): Days | null => (grid.length ? titled(grid) ?? across(grid) ?? across(flip(grid)) ?? pages(grid) : null);

/** The part of the sheet that made it into a table, from 0 to 1. A low one means something was left out. */
export function used(grid: Grid, r: Reading): number {
  const plain = (c: string) => c.replace(/\s+/g, " ").toLowerCase();
  const words = plain(tablesOf(r).flatMap((t) => [t.title, t.label, ...t.columns.map((c) => c.name), ...t.rows.flatMap((x) => [x.name, x.room, x.subject, x.section, x.home, ...x.cells])]).join(" | "));
  const all = grid.flat().filter((c) => c && !NOTHING.test(c) && !looksPeriod(c) && !SUB.test(c));
  // A name may have been taken apart, like "Adams KA", and a number by itself is a room.
  const mine = all.filter((c) => /^\d{1,4}[a-z]?$/i.test(c) || words.includes(plain(c)) || plain(c).split(/[^a-z0-9]+/).filter(Boolean).every((x) => words.includes(x)));
  return all.length ? mine.length / all.length : 1;
}

// ---- making a school out of it ----

export const bareSchool = (name = "", cycle: Cycle = "same", days = 1): School => ({ v: 1, id: uid(), name, how: "scratch", cycle, days, from: "", to: "", bells: [], grades: [], groups: [], subjects: [], teachers: [], lessons: [], duties: [], specialDays: [], ticks: [] });
export const newTeacher = (name: string, more: Partial<Teacher> = {}): Teacher => ({ id: uid(), name, room: "", subjects: [], grades: [], own: null, planning: 1, away: [], lunch: null, helps: [], ...more });
export const newGrade = (name: string, bell: string): Grade => ({ id: uid(), name, bell, lunch: null, needs: [], specials: { slots: [], from: [], together: true } });

/** One reading for each day of the cycle, or one for every day. */
export function toSchool(readings: Reading[], cells: Cell[], cycle: Cycle, name = ""): School {
  const s = bareSchool(name || (readings[0].also && readings[0].title === readings[0].label ? "" : readings[0].title.split("\n")[0].slice(0, 60)), cycle, cycle === "same" ? 1 : readings.length);
  s.how = "sheet";
  const first = readings[0];
  const mean = new Map(cells.map((c) => [c.text, c.meaning]));
  const get = (t: string): Meaning => mean.get(t) ?? { kind: "nothing", sure: true };

  // Bells, a set for each table. Without times in the sheet, start with 50 minute periods to be corrected.
  const tables = tablesOf(first);
  s.bells = tables.map((t, n): Bell => {
    let at = t.columns.find((c) => c.start !== null)?.start ?? 480;
    const name = noDay(t.label).split("\n")[0].slice(0, 40);
    return { id: uid(), name: tables.length < 2 ? "Bell schedule" : name || `Bells ${n + 1}`, slots: t.columns.map((c) => {
      const start = c.start ?? at, end = c.end !== null && c.end > start ? c.end : start + (c.kind === "class" ? 50 : 25);
      at = end + (c.kind === "class" ? 3 : 0);
      return { id: uid(), name: c.name, start, end, kind: c.kind };
    }) };
  });
  const main = s.bells[0];
  const bellOf = (slot: string | null) => s.bells.find((x) => x.slots.some((y) => y.id === slot));

  const gradeIds = new Map<string, Grade>();
  const grade = (key: string) => {
    let g = gradeIds.get(key);
    if (!g) gradeIds.set(key, (g = newGrade(gradeName(key), main.id)));
    return g;
  };
  const group = (code: string, key: string) => {
    let g = s.groups.find((x) => x.name.toLowerCase() === code.toLowerCase());
    if (!g) s.groups.push((g = { id: uid(), name: code, grade: grade(key || "Other").id }));
    return g;
  };
  const subject = (label: string): Subject => {
    let x = s.subjects.find((y) => y.name.toLowerCase() === label.toLowerCase());
    if (!x) s.subjects.push((x = { id: uid(), name: label, special: subjectIn(label)?.special ?? false, atOnce: 1 }));
    return x;
  };
  const teacher = (label: string, more: Partial<Teacher> = {}) => {
    let t = s.teachers.find((x) => x.name.toLowerCase() === label.toLowerCase()) ?? s.teachers.find((x) => surname(x.name) === surname(label) && (!/\s/.test(label.trim()) || !/\s/.test(x.name)));
    if (!t) s.teachers.push((t = newTeacher(label, more)));
    return t;
  };

  const whose = new Map<Row, Teacher>();
  for (const r of readings.flatMap(tablesOf)) if (r.by === "teacher") for (const row of r.rows) {
    const own = subjectIn(row.name);
    const label = clean((own && /[(\-–—:,/]/.test(row.name) ? own.rest : row.name).replace(/\(\s*\)/g, " ")) || row.name;
    whose.set(row, teacher(label.slice(0, 60), { room: row.room }));
  }

  // A class called after its teacher, where the sheet never says 1A
  const homeOf = (t: Teacher, row?: Row) => {
    if (t.own) return s.groups.find((g) => g.id === t.own)!;
    if (row?.home) { const g = group(row.home, gradeOf(row.home)); t.own = g.id; return g; }
    const section = row?.section || row?.name || "";
    const g = group(`${t.name.replace(/\b(mr|mrs|ms|miss|mx|dr)\b\.?\s*/gi, "").split(",")[0].trim()}'s class`, gradeIn(section) || gradeOf(section));
    t.own = g.id;
    return g;
  };

  const lessons = new Map<string, Lesson>();
  const lunchVotes = new Map<string, Map<string, number>>();
  const moving = new Set<Teacher>(); // eats at a different time on some days, so no one time is theirs
  const visits: { subject: string; group: Group; slot: string; day: number }[] = [];
  const times = new Map<Lesson, number>(); // when the cell itself says so
  readings.forEach((sheet, day) => tablesOf(sheet).forEach((r, n) => {
    const main = s.bells[n];
    if (!main) return;
    r.rows.forEach((row) => {
      const mineCells = row.cells.map(get);
      if (r.by === "subject") {
        const x = subject(subjectIn(row.name)?.name ?? row.name);
        mineCells.forEach((m, i) => {
          const slot = main.slots[i];
          if (slot?.kind === "class" && m.kind === "class") add({ subject: x.id, groups: m.groups.map((c) => group(c, gradeOf(c)).id), teachers: m.teacher ? [teacher(m.teacher).id] : [], slot: slot.id, label: row.cells[i].replace(/\n/g, " ") }, day, row.cells[i]);
        });
      } else if (r.by === "teacher") {
        const own = subjectIn(row.name);
        const t = whose.get(row)!;
        const usual = subjectIn(row.subject)?.name ?? own?.name ?? "";
        // Several subjects and never a class: this teacher keeps one class all day.
        const coded = mineCells.some((m) => m.kind === "class" && m.groups.length);
        const bare = mineCells.filter((m): m is Extract<Meaning, { kind: "class" }> => m.kind === "class" && !m.groups.length && !m.grade && !!m.subject && !subjectIn(m.subject)?.special);
        const keeps = new Set(bare.map((m) => m.subject)).size >= (row.home ? 1 : 3) && !coded;
        mineCells.forEach((m, i) => {
          const slot = main.slots[i];
          if (!slot || slot.kind !== "class") return;
          if (m.kind === "lunch") {
            if (!main.slots.some((x) => x.kind === "lunch")) { if (t.lunch && t.lunch !== slot.id) moving.add(t); t.lunch = slot.id; }
            return;
          }
          if (m.kind !== "class") return;
          const label = m.subject || usual;
          // "PE" in the row of someone who keeps one class: the class goes there, and the teacher plans.
          if (keeps && !m.grade && subjectIn(label)?.special) { visits.push({ subject: label, group: homeOf(t, row), slot: slot.id, day }); return; }
          const groups = m.groups.map((c) => (c[0] === "@" ? homeOf(s.teachers.find((x) => surname(x.name) === c.slice(1))!, tables.flatMap((x) => x.rows).find((x) => surname(x.name) === c.slice(1))) : group(c, gradeOf(c))));
          if (!groups.length && (keeps ? bare.includes(m) : row.home && !m.grade && !coded)) groups.push(homeOf(t, row));
          const x = label ? subject(label) : null;
          const g = groups.length ? null : m.grade ? grade(m.grade) : null;
          add({ subject: x?.id ?? "", groups: groups.map((z) => z.id), teachers: [t.id], slot: slot.id, label: row.cells[i].replace(/\n/g, " ") }, day, row.cells[i]);
          if (g && !t.grades.includes(g.id)) t.grades.push(g.id);
        });
      } else {
        const code = row.name.trim().replace(/^home ?room\s*/i, "");
        const key = codesIn(code).codes[0] ?? code;
        const g = group(key, gradeOf(key) || gradeIn(row.section));
        mineCells.forEach((m, i) => {
          const slot = main.slots[i];
          if (!slot || slot.kind !== "class") return;
          if (m.kind === "lunch") {
            const v = lunchVotes.get(g.grade) ?? new Map<string, number>();
            v.set(slot.id, (v.get(slot.id) ?? 0) + 1);
            lunchVotes.set(g.grade, v);
          }
          if (m.kind !== "class") return;
          add({ subject: m.subject ? subject(m.subject).id : "", groups: [g.id], teachers: m.teacher ? [teacher(m.teacher).id] : [], slot: slot.id, label: row.cells[i].replace(/\n/g, " ") }, day, row.cells[i]);
        });
      }
    });
  }));
  function add(l: Pick<Lesson, "subject" | "groups" | "teachers" | "slot" | "label">, day: number, cell: string) {
    const key = [l.subject || l.label, l.groups.join(), l.teachers.join(), l.slot].join("|");
    const old = lessons.get(key);
    if (old) old.days |= 1 << day;
    else { const x = { id: uid(), len: 1, days: 1 << day, locked: false, ...l }; lessons.set(key, x); const at = timesIn(cell)[0]; if (at !== undefined) times.set(x, at); }
  }

  // Nothing to add when the art teacher's own row says so already
  for (const v of visits) if (![...lessons.values()].some((l) => l.slot === v.slot && has(l.days, v.day) && l.teachers.length && l.groups.includes(v.group.id))) add({ subject: subject(v.subject).id, groups: [v.group.id], teachers: [], slot: v.slot, label: v.subject }, v.day, "");

  // A grade goes by the bells most of its classes are in. The art teacher may be listed with the other
  // building, so an art class moves over to the period its own grade has at that time.
  if (s.bells.length > 1) {
    const all = [...lessons.values()], gradeOfClass = (id: string) => [...gradeIds.values()].find((g) => g.id === s.groups.find((x) => x.id === id)?.grade)!;
    const special = (l: Lesson) => !!s.subjects.find((x) => x.id === l.subject)?.special;
    for (const g of gradeIds.values()) {
      const votes = s.bells.map((b) => all.filter((l) => bellOf(l.slot) === b && l.groups.some((x) => gradeOfClass(x) === g)).reduce((sum, l) => sum + (special(l) ? 0.1 : 1), 0));
      g.bell = s.bells[votes.indexOf(Math.max(...votes))].id;
    }
    for (const l of all) {
      const goal = l.groups.length ? s.bells.find((b) => b.id === gradeOfClass(l.groups[0]).bell)! : null, from = bellOf(l.slot)!;
      if (!goal || goal === from) continue;
      const was = from.slots.find((x) => x.id === l.slot)!, own = times.get(l);
      const far = (x: { start: number; end: number }) => (own !== undefined ? Math.abs(x.start - own) : Math.abs(x.start + x.end - was.start - was.end) / 2);
      const near = goal.slots.filter((x) => x.kind === "class").sort((a, b) => far(a) - far(b))[0];
      l.slot = near && far(near) <= 40 ? near.id : null;
    }
  }

  // The same class with the same teacher for two periods in a row is one double period. In a sheet with a
  // row for every 15 minutes it can be longer.
  const brief = new Set(s.bells.flatMap((b) => b.slots.filter((x) => x.end - x.start < 40).map((x) => x.id)));
  const order = s.bells.flatMap((b) => ["", ...b.slots.map((x) => x.id)]); // the gap keeps one set's last period from joining the next one's first
  for (const l of [...lessons.values()].sort((a, b) => order.indexOf(a.slot!) - order.indexOf(b.slot!))) {
    const i = order.indexOf(l.slot!);
    const before = i > 0 && l.slot && s.lessons.find((o) => o.slot && order.indexOf(o.slot) + o.len === i && (o.len === 1 || brief.has(l.slot!) || brief.has(o.slot)) && o.days === l.days && o.subject === l.subject && o.groups.length > 0 && o.groups.join() === l.groups.join() && o.teachers.join() === l.teachers.join());
    if (before && l.subject) before.len++; else s.lessons.push(l);
  }
  s.grades = [...gradeIds.values()].sort((a, b) => rank(a.name) - rank(b.name));
  s.groups.sort((a, b) => s.grades.findIndex((g) => g.id === a.grade) - s.grades.findIndex((g) => g.id === b.grade) || a.name.localeCompare(b.name, undefined, { numeric: true }));

  // Teachers of a grade vote on its lunch
  const noLunch = (b?: Bell) => !b?.slots.some((x) => x.kind === "lunch");
  if (s.bells.some(noLunch)) {
    for (const t of s.teachers) {
      if (!t.lunch) continue;
      const mine = s.lessons.filter((l) => l.teachers.includes(t.id));
      const tally = new Map<string, number>();
      for (const l of mine) for (const g of l.groups) { const id = s.groups.find((x) => x.id === g)!.grade; tally.set(id, (tally.get(id) ?? 0) + 1); }
      const most = [...tally].sort((a, b) => b[1] - a[1])[0];
      if (!most) continue;
      const v = lunchVotes.get(most[0]) ?? new Map<string, number>();
      v.set(t.lunch, (v.get(t.lunch) ?? 0) + most[1] / mine.length);
      lunchVotes.set(most[0], v);
    }
    for (const g of s.grades) {
      const bell = s.bells.find((b) => b.id === g.bell);
      if (!noLunch(bell)) continue;
      const busy = (slot: string) => s.lessons.filter((l) => l.slot === slot && l.groups.some((x) => s.groups.find((y) => y.id === x)!.grade === g.id)).length;
      g.lunch = [...(lunchVotes.get(g.id) ?? [])].filter(([slot]) => bellOf(slot) === bell).sort((a, b) => b[1] - busy(b[0]) - (a[1] - busy(a[0])))[0]?.[0] ?? null;
    }
    for (const t of moving) t.lunch = null;
    // Only keep a teacher's own lunch when it isn't the one we'd work out anyway.
    for (const t of s.teachers) if (t.lunch) { const g = new Set(s.lessons.filter((l) => l.teachers.includes(t.id)).flatMap((l) => l.groups.map((x) => s.groups.find((y) => y.id === x)!.grade))); if (g.size === 1 && s.grades.find((x) => g.has(x.id))?.lunch === t.lunch) t.lunch = null; }
  }
  learn(s);
  return s;
}
const rank = (name: string) => (/^pre/i.test(name) ? -1 : /^kinder/i.test(name) ? 0 : +(/\d+/.exec(name)?.[0] ?? 99));

/** Works out what each grade takes and each teacher teaches from the schedule itself. */
export function learn(s: School) {
  for (const t of s.teachers) {
    const mine = s.lessons.filter((l) => l.teachers.includes(t.id));
    t.subjects = [...new Set([...t.subjects, ...mine.map((l) => l.subject).filter(Boolean)])];
    const grades = [...new Set([...t.grades, ...mine.flatMap((l) => l.groups.map((g) => s.groups.find((x) => x.id === g)!.grade))])];
    const special = t.subjects.length > 0 && t.subjects.every((x) => s.subjects.find((y) => y.id === x)?.special);
    t.grades = special && grades.length === s.grades.length ? [] : grades;
  }
  for (const g of s.grades) {
    const groups = s.groups.filter((x) => x.grade === g.id);
    const mine = s.lessons.filter((l) => l.groups.some((x) => groups.some((y) => y.id === x)));
    const special = new Set(s.subjects.filter((x) => x.special).map((x) => x.id));
    const per = groups.map((c) => {
      const all = mine.filter((l) => l.groups.includes(c.id) && special.has(l.subject));
      return Math.round(all.reduce((n, l) => n + count(l.days), 0) / s.days);
    });
    const n = Math.max(0, ...per);
    const times = [...new Set(mine.filter((l) => special.has(l.subject)).map((l) => l.slot))];
    const at = times.length === n;
    g.specials = { slots: Array.from({ length: n }, (_, i) => (at ? times[i] ?? null : null)), from: n ? [...new Set(mine.filter((l) => special.has(l.subject)).map((l) => l.subject))] : [], together: at || groups.length === 1 };
    const needs: Need[] = [];
    for (const x of s.subjects) {
      if (x.special) continue;
      const takes = groups.map((c) => ({ id: c.id, list: mine.filter((l) => l.subject === x.id && l.groups.includes(c.id)) })).filter((c) => c.list.length);
      const shapes = new Map<string, string[]>();
      for (const c of takes) {
        let day = 0;
        for (let d = 0; d < s.days; d++) if (c.list.some((l) => has(l.days, d))) day++;
        const len = Math.max(...c.list.map((l) => l.len));
        const key = `${day}|${len}|${Math.max(1, Math.round(c.list.reduce((m, l) => m + count(l.days) * l.len, 0) / (day * len)))}`;
        shapes.set(key, [...(shapes.get(key) ?? []), c.id]);
      }
      for (const [key, ids] of shapes) {
        const [days, len, twice] = key.split("|").map(Number);
        for (let i = 0; i < twice; i++) needs.push({ id: uid(), subject: x.id, days, len, only: ids.length === groups.length ? [] : ids });
      }
    }
    g.needs = needs;
  }
}
