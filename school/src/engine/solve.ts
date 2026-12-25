import {
  allDays, classSlots, count, groupsIn, has, isAway, look, lunchSlot, specialsOf, takers, uid,
  type Grade, type Lesson, type School, type Slot, type Teacher,
} from "./types";

// Makes the schedule. First it decides who teaches what, then when. Every class, teacher lunch and
// planning period is a piece to place, and nobody can be in two places at once. A piece that has to go
// where others already are moves them out, and they look for a new spot, until everything fits.

export function random(seed: number): () => number {
  let a = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The day cut at every bell of every bell schedule, so different grades can keep different times. */
export function cutTimes(s: School) {
  const marks = [...new Set(s.bells.flatMap((b) => b.slots.flatMap((x) => [x.start, x.end])))].sort((a, b) => a - b);
  const parts = new Map<string, number[]>();
  for (const b of s.bells) for (const x of b.slots) parts.set(x.id, marks.slice(0, -1).flatMap((m, i) => (m >= x.start && marks[i + 1] <= x.end ? [i] : [])));
  return { size: Math.max(1, marks.length - 1), parts };
}

export interface Spot { slot: string; days: number; keys: number[]; soft: number }
export interface Piece {
  lesson: Lesson | null;
  spots: Spot[];
  at: Spot | null;
  /** Where it was before a change. Going back there costs nothing. */
  home: Spot | null;
  /** Never moved out of the way. */
  fixed: boolean;
  bumped: number;
  tabu: Map<Spot, number>;
}

/** Turns a school into numbered people and moments, and holds who is where. */
export class Table {
  private who = new Map<string, number>();
  private cells: number;
  private D: number;
  private parts: Map<string, number[]>;
  private taken: (Piece[] | undefined)[] = [];
  constructor(s: School) {
    const { size, parts } = cutTimes(s);
    this.D = s.days;
    this.parts = parts;
    this.cells = size * s.days;
  }
  keys(people: string[], slots: string[], days: number): number[] {
    const out: number[] = [];
    for (const p of people) {
      let n = this.who.get(p);
      if (n === undefined) this.who.set(p, (n = this.who.size));
      for (const id of slots) for (const part of this.parts.get(id) ?? []) for (let d = 0; d < this.D; d++) if (has(days, d)) out.push(n * this.cells + part * this.D + d);
    }
    return out;
  }
  clear() { this.taken = []; }
  hits(p: Piece, spot: Spot): Piece[] {
    const out: Piece[] = [];
    for (const k of spot.keys) for (const q of this.taken[k] ?? []) if (q !== p && !out.includes(q)) out.push(q);
    return out;
  }
  put(p: Piece, spot: Spot) {
    p.at = spot;
    for (const k of spot.keys) (this.taken[k] ??= []).push(p);
  }
  lift(p: Piece) {
    for (const k of p.at?.keys ?? []) { const list = this.taken[k]!; list.splice(list.indexOf(p), 1); }
    p.at = null;
  }
}

/** Every way to pick `n` days, with the evenly spread ones first. */
export function dayPicks(days: number, n: number): { days: number; soft: number }[] {
  const all = (1 << days) - 1;
  if (n >= days) return [{ days: all, soft: 0 }];
  const out: { days: number; soft: number }[] = [];
  for (let m = 1; m <= all; m++) {
    if (count(m) !== n) continue;
    let side = 0;
    for (let d = 1; d < days; d++) if (has(m, d) && has(m, d - 1)) side++;
    out.push({ days: m, soft: side * 0.15 });
  }
  return out;
}

/** Runs of `len` periods in a row that this grade can use. */
export function starts(s: School, g: Grade, len: number): string[][] {
  const slots = look(s).bell.get(g.bell)?.slots ?? [];
  const ok = new Set(classSlots(s, g).map((x) => x.id));
  return slots.flatMap((_, i) => {
    const run = slots.slice(i, i + len);
    return run.length === len && run.every((x) => ok.has(x.id)) ? [run.map((x) => x.id)] : [];
  });
}
/** Runs for a class that belongs to no grade, on the bell schedule it is in now. */
const loose = (s: School, slot: string | null, len: number): string[][] => {
  const b = look(s).bell.get(look(s).slot.get(slot ?? "")?.bell ?? "") ?? s.bells[0];
  return (b?.slots ?? []).flatMap((_, i, all) => { const run = all.slice(i, i + len); return run.length === len && run.every((x) => x.kind === "class") ? [run.map((x) => x.id)] : []; });
};

const free = (s: School, teachers: string[], run: string[], days: number) =>
  teachers.every((id) => {
    const t = look(s).teacher.get(id);
    if (!t) return true;
    for (let d = 0; d < s.days; d++) if (has(days, d) && run.some((x) => isAway(t, x, d))) return false;
    return true;
  });

/**
 * Everywhere a lesson may go by the rules. Clashes with others are the table's business.
 * apart: a class doesn't get the same subject, or two specials, twice in one day.
 */
export function spotsFor(s: School, t: Table, l: Lesson, apart = false): Spot[] {
  const k = look(s);
  const grades = [...new Set(l.groups.map((g) => k.group.get(g)?.grade))].flatMap((g) => (g && k.grade.get(g) ? [k.grade.get(g)!] : []));
  let runs = grades.length ? starts(s, grades[0], l.len) : loose(s, l.slot, l.len);
  for (const g of grades.slice(1)) { const also = new Set(starts(s, g, l.len).map((r) => r[0])); runs = runs.filter((r) => also.has(r[0])); }
  const picks = dayPicks(s.days, count(l.days));
  const people = [...l.groups.map((g) => `g${g}`), ...l.teachers.map((x) => `t${x}`)];
  const special = k.subject.get(l.subject)?.special;
  const once = !apart || count(l.days) === s.days || (special && grades.some((g) => g.specials.slots.length !== 1)) ? [] : l.groups.map((g) => `x${g}|${special ? "special" : l.subject}`);
  return runs.flatMap((run) => picks.filter((p) => free(s, l.teachers, run, p.days)).map((p) => ({
    slot: run[0], days: p.days, soft: p.soft, keys: [...t.keys(people, run, p.days), ...t.keys(once, once.length ? [s.bells[0].slots[0].id] : [], p.days)],
  })));
}

/** Lunch and planning, for one teacher. They are placed like classes, so nobody goes without. */
export function breaksFor(s: School, t: Table, x: Teacher, lessons: Lesson[]): Piece[] {
  const k = look(s);
  const mine = lessons.filter((l) => l.teachers.includes(x.id));
  if (!mine.length) return [];
  const grades = [...new Set([...mine.flatMap((l) => l.groups.map((g) => k.group.get(g)?.grade ?? "")), ...(mine.some((l) => l.groups.length) ? [] : x.grades)])].flatMap((g) => (k.grade.get(g) ? [k.grade.get(g)!] : []));
  const every = mine.every((l) => count(l.days) === s.days) && !x.away.some((a) => a.includes("@"));
  const turns = every ? [allDays(s)] : Array.from({ length: s.days }, (_, d) => 1 << d);
  const who = [`t${x.id}`];
  const piece = (slots: Slot[], days: number): Piece[] => {
    const spots = slots.filter((y) => free(s, [x.id], [y.id], days)).map((y) => ({ slot: y.id, days, soft: 0, keys: t.keys(who, [y.id], days) }));
    return spots.length ? [{ lesson: null, spots, at: null, home: null, fixed: false, bumped: 0, tabu: new Map() }] : [];
  };
  const set = x.lunch ? k.slot.get(x.lunch) : undefined;
  const lunches = set ? [set] : grades.map((g) => lunchSlot(s, g)).filter((y, i, all): y is Slot => !!y && all.findIndex((z) => z?.start === y.start && z.end === y.end) === i);
  const bells = grades.length ? [...new Set(grades.map((g) => g.bell))] : s.bells.slice(0, 1).map((b) => b.id);
  const open = bells.flatMap((b) => k.bell.get(b)!.slots.filter((y) => y.kind === "class")).filter((y, i, all) => all.findIndex((z) => z.start === y.start && z.end === y.end) === i);
  return turns.flatMap((days) => {
    return open.some((y) => free(s, [x.id], [y.id], days)) ? [...(lunches.length ? piece(lunches, days) : []), ...Array.from({ length: x.planning }, () => piece(open, days)).flat()] : [];
  });
}

export const pieceFor = (s: School, t: Table, l: Lesson, apart = false): Piece => ({ lesson: l, spots: spotsFor(s, t, l, apart), at: null, home: null, fixed: false, bumped: 0, tabu: new Map() });

/** Places what's in the queue, moving others out of the way when it must. Returns what is still left over. */
export function settle(t: Table, queue: Piece[], rnd: () => number, steps: number, stay = 0): Piece[] {
  const stuck: Piece[] = [];
  let step = 0;
  while (queue.length && step < steps) {
    step++;
    const p = queue.shift()!;
    let best: Spot | null = null, bestHits: Piece[] = [], low = Infinity;
    for (const spot of p.spots) {
      const hits = t.hits(p, spot);
      if (hits.some((h) => h.fixed)) continue;
      let cost = spot.soft + rnd() * 0.3;
      for (const h of hits) cost += 1 + 4 / h.spots.length + h.bumped * 0.02 + (h.at === h.home ? stay : 0);
      if ((p.tabu.get(spot) ?? 0) > step) cost += 3;
      if (cost < low) { low = cost; best = spot; bestHits = hits; if (cost <= 0) break; }
    }
    if (!best) { stuck.push(p); continue; }
    for (const h of bestHits) {
      h.tabu.set(h.at!, step + 8 + rnd() * 10);
      h.bumped++;
      t.lift(h);
      queue.push(h);
    }
    t.put(p, best);
  }
  return [...stuck, ...queue];
}

// ---- who teaches what ----

export interface Ask { groups: string[]; grade: string; subject: string; days: number; len: number }
export interface Short { grade: string; subject: string; classes: number; /** Teachers who could take it with a small change. */ could: { teacher: string; needs: "subject" | "grade" | "room" }[] }

/** Classes that go to a special together when its teacher takes two at once. */
const bunch = (ids: string[], size: number) => Array.from({ length: Math.ceil(ids.length / size) }, (_, i) => ids.slice(i * size, i * size + size));

export function asks(s: School): Ask[] {
  const out: Ask[] = [];
  for (const g of s.grades) {
    for (const n of g.needs) {
      const subject = look(s).subject.get(n.subject);
      if (subject) for (const groups of bunch(takers(s, g, n).map((x) => x.id), Math.max(1, subject.atOnce))) out.push({ groups, grade: g.id, subject: n.subject, days: Math.min(n.days, s.days), len: n.len });
    }
  }
  return out;
}

/** Class periods in a teacher's cycle, after lunch and planning. */
export function roomFor(s: School, t: Teacher): number {
  const grades = t.grades.length ? s.grades.filter((g) => t.grades.includes(g.id)) : s.grades;
  const per = grades.map((g) => {
    const slots = classSlots(s, g);
    let open = 0;
    for (let d = 0; d < s.days; d++) open += Math.max(0, slots.filter((x) => !isAway(t, x.id, d)).length - t.planning);
    return open;
  });
  return per.length ? Math.min(...per) : 0;
}

const teaches = (t: Teacher, subject: string, grade: string) => t.subjects.includes(subject) && (!t.grades.length || t.grades.includes(grade));

interface Station { teacher: string; subject: string }
/** One place in the specials rotation for each class a specials teacher can take at once. */
export function stationsFor(s: School, g: Grade, rnd = () => 0): Station[] {
  const subjects = specialsOf(s, g);
  const list = s.teachers.flatMap((t) => {
    const mine = subjects.filter((x) => teaches(t, x.id, g.id));
    if (!mine.length) return [];
    const pick = mine[Math.floor(rnd() * mine.length)];
    return Array.from({ length: Math.max(1, pick.atOnce) }, () => ({ teacher: t.id, subject: pick.id }));
  });
  return list;
}

/** Shares the classes out. Hard-to-staff ones go first, and someone full can hand one on to a colleague. */
export function staff(s: School, list: Ask[], used: Map<string, number>, rnd: () => number) {
  const room = new Map(s.teachers.map((t) => [t.id, roomFor(s, t)]));
  const load = new Map(s.teachers.map((t) => [t.id, used.get(t.id) ?? 0]));
  const mine = new Map(s.teachers.map((t) => [t.id, [] as Ask[]]));
  const size = (a: Ask) => a.days * a.len;
  const can = new Map(list.map((a) => [a, s.teachers.filter((t) => teaches(t, a.subject, a.grade))]));
  const take = (t: Teacher, a: Ask) => { mine.get(t.id)!.push(a); load.set(t.id, load.get(t.id)! + size(a)); };
  const drop = (t: Teacher, a: Ask) => { const m = mine.get(t.id)!; m.splice(m.indexOf(a), 1); load.set(t.id, load.get(t.id)! - size(a)); };
  const fits = (t: Teacher, a: Ask) => load.get(t.id)! + size(a) <= room.get(t.id)!;
  const own = (t: Teacher, a: Ask) => !!t.own && a.groups.includes(t.own);
  const wants = (t: Teacher, a: Ask) => load.get(t.id)! / Math.max(1, room.get(t.id)!) - (own(t, a) ? 5 : 0) + (t.own && !own(t, a) ? 0.3 : 0)
    - (mine.get(t.id)!.some((m) => m.subject === a.subject && m.grade === a.grade) ? 0.12 : 0) + rnd() * 0.05;
  const give = (a: Ask, seen: Set<string>): boolean => {
    const people = can.get(a)!.filter((t) => !seen.has(t.id)).map((t) => ({ t, w: wants(t, a) })).sort((x, y) => x.w - y.w).map((x) => x.t);
    for (const t of people) if (fits(t, a)) { take(t, a); return true; }
    for (const t of people) {
      seen.add(t.id);
      if (size(a) > room.get(t.id)!) continue;
      for (const m of [...mine.get(t.id)!]) {
        drop(t, m);
        if (fits(t, a) && give(m, seen)) { take(t, a); return true; }
        take(t, m);
      }
    }
    return false;
  };
  const order = [...list].sort((a, b) => can.get(a)!.length - can.get(b)!.length || size(b) - size(a));
  // A teacher's own class comes before anyone else's.
  const first = order.filter((a) => can.get(a)!.some((t) => own(t, a)));
  const without: Ask[] = [];
  for (const a of [...first, ...order.filter((x) => !first.includes(x))]) if (!give(a, new Set())) without.push(a);
  return { mine, without, load, room };
}

/** What can't be staffed, before any schedule is made, and who might help. */
export function shortages(s: School): { short: Short[]; specials: { grade: string; classes: number; places: number }[]; load: Map<string, number>; room: Map<string, number> } {
  const list = asks(s);
  const { without, load, room } = staff(s, list, specialsLoad(s), random(1));
  const by = new Map<string, Short>();
  for (const a of without) {
    const key = `${a.grade}|${a.subject}`;
    const one = by.get(key) ?? { grade: a.grade, subject: a.subject, classes: 0, could: [] };
    one.classes += a.groups.length;
    by.set(key, one);
  }
  for (const one of by.values()) {
    const left = (t: Teacher) => room.get(t.id)! - load.get(t.id)! >= s.days;
    one.could = s.teachers.filter(left).flatMap((t): Short["could"] => {
      const special = t.subjects.length > 0 && t.subjects.every((x) => look(s).subject.get(x)?.special);
      const subject = t.subjects.includes(one.subject), grade = !t.grades.length || t.grades.includes(one.grade);
      return special ? [] : subject && !grade ? [{ teacher: t.id, needs: "grade" as const }] : !subject && grade && t.grades.length ? [{ teacher: t.id, needs: "subject" as const }] : [];
    }).sort((a, b) => a.needs.localeCompare(b.needs)).slice(0, 4);
  }
  const specials = s.grades.flatMap((g) => {
    if (!g.specials.slots.length) return [];
    const classes = groupsIn(s, g.id).length, places = stationsFor(s, g).length;
    return (g.specials.together ? classes > places : classes > 0 && !places) ? [{ grade: g.id, classes, places }] : [];
  });
  return { short: [...by.values()], specials, load, room };
}

/** How much of their time specials teachers already give to the rotation. */
function specialsLoad(s: School): Map<string, number> {
  const used = new Map<string, number>();
  for (const g of s.grades) {
    const st = stationsFor(s, g), classes = groupsIn(s, g.id).length;
    if (!st.length || !classes) continue;
    const people = [...new Set(st.map((x) => x.teacher))];
    for (const t of people) used.set(t, (used.get(t) ?? 0) + (g.specials.together ? Math.min(1, classes / st.length) : classes / st.length) * s.days * g.specials.slots.length);
  }
  return used;
}

// ---- specials ----

interface Block { key: string; people: string[]; slot: Slot; classes: number; places: number }
interface Turn { slot: string; /** Classes from other grades that go ahead of these in the rotation. */ after: number }

/**
 * Picks a period for each grade's specials, so no specials teacher is wanted in two places at once.
 * In a small school, two grades can go at the same time and share the rotation.
 */
function specialTimes(s: School, stations: Map<string, Station[]>, rnd: () => number): Map<string, Turn[]> | null {
  const k = look(s);
  const out = new Map<string, Turn[]>();
  const grades = s.grades.filter((g) => g.specials.together && g.specials.slots.length && stations.get(g.id)!.length && groupsIn(s, g.id).length);
  const jobs = grades.flatMap((g) => g.specials.slots.map((slot, i) => ({ g, slot, i, r: rnd() })));
  // Set times first. After those, any order will do.
  jobs.sort((a, b) => +!a.slot - +!b.slot || a.r - b.r);
  const blocks: Block[] = [];
  /** A specials teacher needs lunch and planning too. */
  const tired = (people: string[], slot: Slot) => people.some((id) => {
    const t = k.teacher.get(id)!;
    const mine = blocks.filter((b) => b.people.includes(id)).length + 1;
    const bell = k.bell.get(k.slot.get(slot.id)!.bell)!.slots;
    return mine > bell.filter((x) => x.kind === "class").length - t.planning - (bell.some((x) => x.kind === "lunch") ? 0 : 1);
  });
  let tries = 0;
  const go = (n: number): boolean => {
    if (n === jobs.length) return true;
    if (tries++ > 3000) return false;
    const { g, slot, i } = jobs[n];
    const st = stations.get(g.id)!;
    const people = [...new Set(st.map((x) => x.teacher))];
    const key = [...people].sort().join();
    const size = groupsIn(s, g.id).length;
    const joins = (x: Slot) => blocks.find((b) => b.key === key && b.slot.id === x.id && b.classes + size <= b.places);
    const all = classSlots(s, g);
    const choices = slot ? all.filter((x) => x.id === slot) : all.map((x) => ({ x, r: rnd() - (joins(x) ? 0.7 : 0) })).sort((a, b) => a.r - b.r).map((y) => y.x);
    for (const x of choices) {
      const mine = out.get(g.id) ?? [];
      if (mine.some((y) => y?.slot === x.id)) continue;
      const block = joins(x);
      if (!block) {
        if (!slot && people.some((t) => k.teacher.get(t)!.away.some((a) => a.split("@")[0] === x.id))) continue;
        if (!slot && (blocks.some((b) => b.slot.start < x.end && x.start < b.slot.end && b.people.some((t) => people.includes(t))) || tired(people, x))) continue;
      }
      const next = [...mine];
      next[i] = { slot: x.id, after: block?.classes ?? 0 };
      out.set(g.id, next);
      if (block) block.classes += size; else blocks.push({ key, people, slot: x, classes: size, places: st.length });
      if (go(n + 1)) return true;
      if (block) block.classes -= size; else blocks.pop();
      out.set(g.id, mine);
    }
    return false;
  };
  return go(0) ? out : null;
}

/** 5A has art on Monday and music on Tuesday while 5B does the opposite, and so on round the specials. */
function specialLessons(s: School, g: Grade, stations: Station[], turns: Turn[] | undefined): { lessons: Lesson[]; missing: number } {
  const per = g.specials.slots.length;
  const groups = groupsIn(s, g.id);
  if (!per || !groups.length) return { lessons: [], missing: 0 };
  const byKey = new Map<string, Lesson>();
  let missing = 0;
  const m = stations.length;
  for (let i = 0; i < groups.length; i++) {
    if (!m || (turns && i >= m)) { missing++; continue; }
    for (let k = 0; k < per; k++) {
      for (let d = 0; d < s.days; d++) {
        const st = stations[(i + (turns?.[k]?.after ?? 0) + d * per + k) % m];
        const key = `${groups[i].id}|${k}|${st.teacher}|${st.subject}`;
        const old = byKey.get(key);
        if (old) old.days |= 1 << d;
        else byKey.set(key, { id: uid(), subject: st.subject, groups: [groups[i].id], teachers: [st.teacher], slot: turns?.[k]?.slot ?? null, len: 1, days: 1 << d, locked: false });
      }
    }
  }
  // Two classes with the same teacher at the same time are one lesson.
  const joined = new Map<string, Lesson>();
  for (const l of byKey.values()) {
    const key = turns ? `${l.teachers[0]}|${l.subject}|${l.slot}|${l.days}` : l.id;
    const old = joined.get(key);
    if (old) old.groups.push(...l.groups); else joined.set(key, l);
  }
  return { lessons: [...joined.values()], missing };
}

// ---- the whole thing ----

/** Part-time subjects have to add up to whole periods. If they can't, some are cut into single days. */
function packs(sizes: number[], bins: number, days: number): boolean {
  const room = Array(Math.max(0, bins)).fill(days);
  const list = [...sizes].sort((a, b) => b - a);
  let tries = 0;
  const go = (i: number): boolean => {
    if (i === list.length) return true;
    if (tries++ > 3000) return false;
    const tried = new Set<number>();
    for (let b = 0; b < room.length; b++) {
      if (room[b] < list[i] || tried.has(room[b])) continue;
      tried.add(room[b]);
      room[b] -= list[i];
      if (go(i + 1)) return true;
      room[b] += list[i];
    }
    return false;
  };
  return go(0);
}

export interface Result {
  lessons: Lesson[];
  /** Lessons with a teacher that found no time. They are in `lessons` too, with no period. */
  left: number;
  /** Classes nobody can teach. They are in `lessons` too, without a teacher. */
  unstaffed: number;
  score: number;
}
export interface BuildOptions { /** Keep who teaches what and only change the times. */ keepTeachers?: boolean; seed?: number }

/** One try at the whole schedule. */
export function attempt(s: School, opt: BuildOptions, seed: number): Result {
  const rnd = random(seed);
  const k = look(s);
  const locked = s.lessons.filter((l) => l.locked && l.slot);
  const usedBy = (list: Lesson[]) => {
    const m = new Map<string, number>();
    for (const l of list) for (const t of l.teachers) m.set(t, (m.get(t) ?? 0) + count(l.days) * l.len);
    return m;
  };
  // Grades with the same specials teachers go round them in the same order, so they can share a period.
  const rank = new Map(s.teachers.map((t) => [t.id, rnd()]));
  const stations = new Map(s.grades.map((g) => [g.id, stationsFor(s, g, rnd).sort((a, b) => rank.get(a.teacher)! - rank.get(b.teacher)!)]));
  let fresh: Lesson[] = [];
  let unstaffed = 0;
  const co = (group: string[], subject: string, lead: string[]) => s.teachers.filter((t) => !lead.includes(t.id) && t.helps.some((h) => group.includes(h.group) && h.subject === subject)).map((t) => t.id);

  if (opt.keepTeachers && s.lessons.length) {
    fresh = s.lessons.filter((l) => !locked.includes(l)).map((l) => ({ ...l }));
    unstaffed = fresh.filter((l) => !l.teachers.length).length;
  } else {
    // Specials
    const done = (g: Grade) => locked.some((l) => k.subject.get(l.subject)?.special && l.groups.some((x) => k.group.get(x)?.grade === g.id));
    const times = specialTimes(s, stations, rnd);
    for (const g of s.grades) {
      if (!g.specials.slots.length) continue;
      const { lessons, missing } = specialLessons(s, g, stations.get(g.id)!, g.specials.together ? times?.get(g.id) : undefined);
      // Locked specials stay, and take the place of what would have been made for that class then.
      const keep = done(g) ? lessons.filter((l) => !locked.some((x) => x.groups.some((y) => l.groups.includes(y)) && k.subject.get(x.subject)?.special)) : lessons;
      fresh.push(...keep);
      unstaffed += missing;
    }
    // Everything else, less what is locked
    const list = asks(s).flatMap((a) => {
      const have = locked.filter((l) => l.subject === a.subject && a.groups.every((g) => l.groups.includes(g))).reduce((n, l) => n + count(l.days), 0);
      return have >= a.days ? [] : [{ ...a, days: a.days - have }];
    });
    const { mine, without } = staff(s, list, usedBy([...fresh, ...locked]), rnd);
    const make = (a: Ask, teachers: string[]): Lesson => ({ id: uid(), subject: a.subject, groups: a.groups, teachers: teachers.length ? [...teachers, ...co(a.groups, a.subject, teachers)] : [], slot: null, len: a.len, days: (1 << a.days) - 1, locked: false });
    for (const [t, all] of mine) fresh.push(...all.map((a) => make(a, [t])));
    fresh.push(...without.map((a) => make(a, [])));
    unstaffed += without.length;

    // Part-time subjects that can't share whole periods are cut into single days.
    for (const g of s.groups) {
      const grade = k.grade.get(g.grade);
      if (!grade) continue;
      const slots = classSlots(s, grade).length;
      for (let guard = 0; guard < 20; guard++) {
        const here = [...fresh, ...locked].filter((l) => l.groups.includes(g.id));
        const full = here.filter((l) => count(l.days) === s.days).reduce((n, l) => n + l.len, 0);
        const part = here.filter((l) => count(l.days) < s.days);
        if (packs(part.flatMap((l) => Array(l.len).fill(count(l.days))), slots - full, s.days)) break;
        const cut = part.filter((l) => !l.locked && count(l.days) > 1 && !k.subject.get(l.subject)?.special).sort((a, b) => count(b.days) - count(a.days))[0];
        if (!cut) break;
        const n = count(cut.days);
        cut.days = (1 << (n - 1)) - 1;
        fresh.push({ ...cut, id: uid(), days: 1 });
      }
    }
  }

  const all = [...locked, ...fresh];
  const table = new Table(s);
  const pieces: Piece[] = [];
  for (const l of all) {
    const p = pieceFor(s, table, l, true);
    if (l.locked && l.slot) { p.spots = [{ slot: l.slot, days: l.days, soft: 0, keys: table.keys([...l.groups.map((g) => `g${g}`), ...l.teachers.map((t) => `t${t}`)], runFrom(s, l), l.days) }]; p.fixed = true; }
    else if (k.subject.get(l.subject)?.special && l.slot && !(opt.keepTeachers && !together(s, l))) p.spots = p.spots.filter((x) => x.slot === l.slot && x.days === l.days);
    pieces.push(p);
  }
  const breaks = s.teachers.flatMap((t) => breaksFor(s, table, t, all));
  const queue = [...pieces, ...breaks].sort((a, b) => +b.fixed - +a.fixed || a.spots.length - b.spots.length);
  for (const p of queue.filter((x) => x.fixed)) table.put(p, p.spots[0]);
  const left = settle(table, queue.filter((x) => !x.fixed), rnd, 400 + queue.length * 40);
  const lessons = pieces.map((p): Lesson => ({ ...p.lesson!, slot: p.at?.slot ?? null, days: p.at?.days ?? p.lesson!.days }));
  // A lunch or planning period that found no spot counts as much as a class that didn't.
  return { lessons, left: left.length, unstaffed, score: left.length * 1000 + unstaffed * 100 + longRuns(s, lessons) };
}

export const runFrom = (s: School, l: Pick<Lesson, "slot" | "len">) => {
  const x = look(s).slot.get(l.slot ?? "");
  return x ? look(s).bell.get(x.bell)!.slots.slice(x.at, x.at + l.len).map((y) => y.id) : [];
};
/** Whether this special belongs to a grade that goes all at once. */
export const together = (s: School, l: Lesson) => l.groups.some((g) => look(s).grade.get(look(s).group.get(g)?.grade ?? "")?.specials.together);

/** Long stretches of teaching without a break. A schedule with fewer is a kinder one. */
function longRuns(s: School, lessons: Lesson[]): number {
  const k = look(s);
  let bad = 0;
  for (const t of s.teachers) {
    const mine = lessons.filter((l) => l.slot && l.teachers.includes(t.id));
    for (let d = 0; d < s.days; d++) {
      const at = mine.filter((l) => has(l.days, d)).map((l) => { const run = runFrom(s, l); return { start: k.slot.get(run[0])!.start, end: k.slot.get(run[run.length - 1])!.end }; }).sort((a, b) => a.start - b.start);
      let from = 0, last = -99;
      for (const x of at) { if (x.start - last > 15) from = x.start; last = x.end; bad += Math.max(0, x.end - from - 180) / 60; }
    }
  }
  return bad / s.days;
}

/** Tries again and again, a little at a time, so the page never freezes. The best try wins. */
export function* build(s: School, opt: BuildOptions = {}): Generator<{ tries: number; best: Result }, Result> {
  let best: Result | null = null;
  const from = Date.now();
  let good = 0;
  for (let i = 0; ; i++) {
    const r = attempt(s, opt, (opt.seed ?? 1) * 1000 + i);
    if (!best || r.score < best.score) best = r;
    if (!r.left) good++;
    const spent = Date.now() - from;
    if (good >= 10 || (good && spent > 700) || spent > 6000 || (i >= 60 && !good && spent > 3500)) return best;
    yield { tries: i + 1, best };
  }
}
export function buildNow(s: School, opt: BuildOptions = {}): Result {
  const run = build(s, opt);
  for (;;) { const r = run.next(); if (r.done) return r.value; }
}
