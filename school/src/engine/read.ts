import { count, has, type Bell, type Cycle, type Grade, type Lesson, type Need, type School, type Slot, type Subject, type Teacher, uid } from "./types";
import type { Grid } from "./sheets";

// Working out what a school's own spreadsheet says. Sheets come in every shape, so each guess is
// shown to the person, who can change it before anything is made from it.

export interface Column { name: string; start: number | null; end: number | null; kind: Slot["kind"] }
export interface Row { name: string; room: string; subject: string; section: string; cells: string[] }
export interface Reading { by: "teacher" | "class"; sideways: boolean; title: string; columns: Column[]; rows: Row[] }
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
const PERIOD = /^(\d{1,2}(st|nd|rd|th)?|[1-9](st|nd|rd|th)?\s*(period|pd|per|block|hour|hr)\.?|(period|pd|per|block|hour|hr|p|b)\.?\s*#?\s*([0-9]{1,2}|[a-h]))$/i;
const PART = /\b(home ?room|hr|advisory|lunch|recess|planning|breakfast|arrival|dismissal|specials?|electives?|related arts|encore|exploratory|enrichment|intervention|win|rti|morning (meeting|work)|pack ?up|bus)\b/i;
const FIXED = /\b(home ?room|advisory|recess|breakfast|arrival|dismissal|morning (meeting|work)|pack ?up|announcements)\b/i;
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
    const cells = r.filter((c) => looksPeriod(c));
    const strong = cells.filter((c) => looksPeriod(c) >= 1.5);
    const kinds = new Set(strong).size, words = new Set(cells.filter((c) => looksPeriod(c) < 1.5)).size;
    // Every period is named once. A list of grades or a column of "Homeroom" repeats itself.
    const score = kinds * 1.5 * (strong.length ? (kinds / strong.length) ** 2 : 1) + Math.min(words, 3) * 0.6 - row * 0.15;
    if (kinds + words >= 2 && score > best.score) best = { row, score };
  });
  return best;
}
const CLASSY = new RegExp(`^(home ?room\\s*)?(PK|K|[1-9]|1[0-2])${NTH}\\s*(grade)?\\s*[-.]?\\s*([A-H]|[1-9])?$|^(1[0-2]|[1-9])0[1-9]$`, "i");

export function readGrid(grid: Grid, sidewaysWanted?: boolean): Reading | null {
  const up = header(grid), side = header(flip(grid));
  const sideways = sidewaysWanted ?? side.score > up.score;
  const g = sideways ? flip(grid) : grid;
  const top = sideways ? side.row : up.row;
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
  // The corner may say "Homeroom" or "Class". Names always come before the first period.
  const first = heads.findIndex((h, x) => x > 0 && looksPeriod(h) > 0);
  if (first < 1) return null;
  const left = heads.slice(0, first);
  const body = g.slice(rows[rows.length - 1] + 1);
  const find = (re: RegExp) => left.findIndex((h) => re.test(h));
  const room = find(/\b(room|rm)\b/i), subject = find(/\b(subject|dept|department|content|position)\b/i);
  let gradeCol = find(/\bgrades?\b/i);
  // The names are in the column with the most different words.
  const variety = left.map((h, x) => (x === room || x === subject ? -1 : new Set(body.map((r) => r[x]).filter((c) => LETTERY.test(c) || CLASSY.test(c))).size + (/\b(teacher|name|staff|class)\b/i.test(h) ? 100 : 0)));
  const name = variety.indexOf(Math.max(...variety));
  if (gradeCol === name) gradeCol = -1;
  const use = heads.map((h, x) => ({ h, x })).filter(({ h, x }) => x >= first && h && !/\b(notes?|room|total|email)\b/i.test(h));
  const out: Row[] = [];
  let section = "";
  for (const r of body) {
    const cells = use.map(({ x }) => r[x] ?? "");
    const who = r[name] ?? "";
    const some = cells.filter(Boolean);
    if (some.length >= 3 && some.every((c) => looksPeriod(c) >= 1.5)) continue; // the header again, for the next group of rows
    if (!some.length || (who && some.every((c) => c === who))) { const title = who || r.find(Boolean) || ""; if (title && !some.some((c) => c !== who)) section = title; continue; }
    const before = out[out.length - 1];
    if (!who) { if (before) before.cells = before.cells.map((c, i) => (c && cells[i] && c !== cells[i] ? `${c}\n${cells[i]}` : c || cells[i])); continue; }
    // One row for the class and one below for the subject, both under a merged name
    if (before?.name === who) { before.cells = before.cells.map((c, i) => (c && cells[i] && c !== cells[i] ? `${c}\n${cells[i]}` : c || cells[i])); continue; }
    out.push({ name: who.replace(/\n/g, " "), room: room >= 0 ? r[room] : "", subject: subject >= 0 ? r[subject] : "", section: gradeCol >= 0 ? r[gradeCol] : section, cells });
  }
  if (!out.length) return null;
  const columns = use.map(({ h }, i): Column => {
    const [start = null, end = null] = timesIn(h);
    const label = clean(noTimes(h.replace(/\n/g, " ")));
    const classes = out.some((r) => codesIn(r.cells[i]).codes.length || (subjectIn(r.cells[i]) && !PLAN.test(r.cells[i])));
    return { name: label || (start === null ? `Period ${i + 1}` : ""), start, end, kind: /\blunch\b/i.test(label) && !classes ? "lunch" : FIXED.test(label) && !classes ? "fixed" : "class" };
  });
  let n = 0;
  for (const c of columns) { if (c.kind === "class") n++; if (!c.name) c.name = `Period ${n}`; if (/^\d{1,2}$/.test(c.name)) c.name = `Period ${c.name}`; }
  // With only start times, a period lasts until the next one.
  columns.forEach((c, i) => { if (c.start !== null && c.end === null && columns[i + 1]?.start) c.end = columns[i + 1].start; });
  const classy = out.filter((r) => CLASSY.test(r.name.trim())).length;
  const title = sideways ? "" : g.slice(0, rows[0]).flat().find((c) => LETTERY.test(c)) ?? "";
  return { by: classy > out.length / 2 ? "class" : "teacher", sideways, title, columns, rows: out };
}

// ---- what a cell means ----

export function meaningOf(text: string, by: Reading["by"], names: Set<string>): Meaning {
  if (NOTHING.test(text)) return { kind: "nothing", sure: true };
  const one = noTimes(text.replace(/\n/g, " "));
  if (DUTY.test(one)) return { kind: "duty", sure: true };
  if (/\blunch\b/i.test(one)) return { kind: "lunch", sure: true };
  const { codes, rest } = codesIn(one);
  const subject = subjectIn(rest);
  if (!codes.length && !subject && PLAN.test(one)) return { kind: "planning", sure: true };
  const grade = codes.length ? gradeOf(codes[0]) : gradeIn(one);
  const left = clean((subject?.rest ?? rest).replace(/\b\d{1,2}(st|nd|rd|th)\b|\bgrades?\b|\bgr\b/gi, " "));
  if (by === "class") {
    const person = left.replace(/[()]/g, "").trim();
    return { kind: "class", groups: [], grade: "", subject: subject?.name ?? "", teacher: person, sure: !!subject };
  }
  // Specials teachers often list whose class it is: "Adams" or "Mrs. Adams' class".
  const whose = !codes.length && left && names.has(surname(left)) ? [`@${surname(left)}`] : [];
  const groups = codes.length ? codes : whose;
  return { kind: "class", groups, grade, subject: subject?.name ?? (groups.length ? "" : left), teacher: "", sure: groups.length > 0 || !!subject };
}

export interface Cell { text: string; times: number; meaning: Meaning }
/** Every different thing written in the sheet, the unsure ones first. */
export function cellsOf(readings: Reading[]): Cell[] {
  const names = new Set(readings.flatMap((r) => (r.by === "teacher" ? r.rows.map((x) => surname(x.name)) : [])));
  const seen = new Map<string, Cell>();
  for (const r of readings) for (const row of r.rows) row.cells.forEach((text) => {
    if (NOTHING.test(text)) return;
    const old = seen.get(text);
    if (old) old.times++; else seen.set(text, { text, times: 1, meaning: meaningOf(text, r.by, names) });
  });
  return [...seen.values()].sort((a, b) => +a.meaning.sure - +b.meaning.sure || b.times - a.times);
}

// ---- making a school out of it ----

export const bareSchool = (name = "", cycle: Cycle = "same", days = 1): School => ({ v: 1, name, how: "scratch", cycle, days, from: "", to: "", bells: [], grades: [], groups: [], subjects: [], teachers: [], lessons: [], duties: [], specialDays: [], ticks: [] });
export const newTeacher = (name: string, more: Partial<Teacher> = {}): Teacher => ({ id: uid(), name, room: "", subjects: [], grades: [], own: null, planning: 1, away: [], lunch: null, helps: [], ...more });
export const newGrade = (name: string, bell: string): Grade => ({ id: uid(), name, bell, lunch: null, needs: [], specials: { slots: [], from: [], together: true } });

/** One reading for each day of the cycle, or one for every day. */
export function toSchool(readings: Reading[], cells: Cell[], cycle: Cycle, name = ""): School {
  const s = bareSchool(name || readings[0].title.split("\n")[0].slice(0, 60), cycle, cycle === "same" ? 1 : readings.length);
  s.how = "sheet";
  const first = readings[0];
  const mean = new Map(cells.map((c) => [c.text, c.meaning]));
  const get = (t: string): Meaning => mean.get(t) ?? { kind: "nothing", sure: true };

  // Bells. Without times in the sheet, start with 50 minute periods to be corrected.
  let at = first.columns.find((c) => c.start !== null)?.start ?? 480;
  const main: Bell = { id: uid(), name: "Bell schedule", slots: first.columns.map((c) => {
    const start = c.start ?? at, end = c.end !== null && c.end > start ? c.end : start + (c.kind === "class" ? 50 : 25);
    at = end + (c.kind === "class" ? 3 : 0);
    return { id: uid(), name: c.name, start, end, kind: c.kind };
  }) };
  s.bells = [main];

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

  if (first.by === "teacher") for (const r of readings) for (const row of r.rows) {
    const own = subjectIn(row.name);
    const label = clean((own && /[(\-–—:,/]/.test(row.name) ? own.rest : row.name).replace(/\(\s*\)/g, " ")) || row.name;
    teacher(label.slice(0, 60), { room: row.room });
  }

  // A class called after its teacher, where the sheet never says 1A
  const homeOf = (t: Teacher, section: string) => {
    if (t.own) return s.groups.find((g) => g.id === t.own)!;
    const g = group(`${t.name.replace(/\b(mr|mrs|ms|miss|mx|dr)\b\.?\s*/gi, "").split(",")[0].trim()}'s class`, gradeIn(section) || gradeOf(section));
    t.own = g.id;
    return g;
  };

  const lessons = new Map<string, Lesson>();
  const lunchVotes = new Map<string, Map<string, number>>();
  readings.forEach((r, day) => {
    r.rows.forEach((row, y) => {
      const mineCells = row.cells.map(get);
      if (r.by === "teacher") {
        const label = first.rows[y]?.name === row.name ? s.teachers[y] : undefined;
        const own = subjectIn(row.name);
        const t = label ?? teacher(clean((own && /[(\-–—:,/]/.test(row.name) ? own.rest : row.name).replace(/\(\s*\)/g, " ")) || row.name);
        const usual = subjectIn(row.subject)?.name ?? own?.name ?? "";
        // Several subjects and never a class: this teacher keeps one class all day.
        const bare = mineCells.filter((m): m is Extract<Meaning, { kind: "class" }> => m.kind === "class" && !m.groups.length && !m.grade && !!m.subject && !subjectIn(m.subject)?.special);
        const keeps = new Set(bare.map((m) => m.subject)).size >= 3 && !mineCells.some((m) => m.kind === "class" && m.groups.length);
        mineCells.forEach((m, i) => {
          const slot = main.slots[i];
          if (!slot || slot.kind !== "class") return;
          if (m.kind === "lunch") {
            if (!main.slots.some((x) => x.kind === "lunch")) t.lunch = slot.id;
            return;
          }
          if (m.kind !== "class") return;
          const label = m.subject || usual;
          const groups = m.groups.map((c) => (c[0] === "@" ? homeOf(s.teachers.find((x) => surname(x.name) === c.slice(1))!, first.rows.find((x) => surname(x.name) === c.slice(1))?.section ?? "") : group(c, gradeOf(c))));
          if (!groups.length && keeps && bare.includes(m)) groups.push(homeOf(t, row.section || row.name));
          const x = label ? subject(label) : null;
          const g = groups.length ? null : m.grade ? grade(m.grade) : null;
          add({ subject: x?.id ?? "", groups: groups.map((z) => z.id), teachers: [t.id], slot: slot.id, label: row.cells[i].replace(/\n/g, " ") }, day);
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
          add({ subject: m.subject ? subject(m.subject).id : "", groups: [g.id], teachers: m.teacher ? [teacher(m.teacher).id] : [], slot: slot.id, label: row.cells[i].replace(/\n/g, " ") }, day);
        });
      }
    });
  });
  function add(l: Pick<Lesson, "subject" | "groups" | "teachers" | "slot" | "label">, day: number) {
    const key = [l.subject || l.label, l.groups.join(), l.teachers.join(), l.slot].join("|");
    const old = lessons.get(key);
    if (old) old.days |= 1 << day;
    else lessons.set(key, { id: uid(), len: 1, days: 1 << day, locked: false, ...l });
  }

  // The same class with the same teacher for two periods in a row is one double period.
  const order = main.slots.map((x) => x.id);
  for (const l of [...lessons.values()].sort((a, b) => order.indexOf(a.slot!) - order.indexOf(b.slot!))) {
    const i = order.indexOf(l.slot!);
    const before = i > 0 && s.lessons.find((o) => o.len === 1 && o.slot === order[i - 1] && o.days === l.days && o.subject === l.subject && o.groups.length > 0 && o.groups.join() === l.groups.join() && o.teachers.join() === l.teachers.join());
    if (before && l.subject) before.len = 2; else s.lessons.push(l);
  }
  s.grades = [...gradeIds.values()].sort((a, b) => rank(a.name) - rank(b.name));
  s.groups.sort((a, b) => s.grades.findIndex((g) => g.id === a.grade) - s.grades.findIndex((g) => g.id === b.grade) || a.name.localeCompare(b.name, undefined, { numeric: true }));

  // Teachers of a grade vote on its lunch
  if (!main.slots.some((x) => x.kind === "lunch")) {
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
      const busy = (slot: string) => s.lessons.filter((l) => l.slot === slot && l.groups.some((x) => s.groups.find((y) => y.id === x)!.grade === g.id)).length;
      g.lunch = [...(lunchVotes.get(g.id) ?? [])].sort((a, b) => b[1] - busy(b[0]) - (a[1] - busy(a[0])))[0]?.[0] ?? null;
    }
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
