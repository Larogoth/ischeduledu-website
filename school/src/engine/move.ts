import { Table, breaksFor, pieceFor, random, runFrom, settle, spotsFor, together, type Piece } from "./solve";
import { classSlots, count, has, isAway, look, lunchSlot, nameOf, slotsOf, spanOf, overlap, type Lesson, type School } from "./types";
import { freeSlots, lunchOf } from "./review";

// Moving one class. Whatever is in its way finds a new place, and as few others as possible change.

export interface Moved { lessons: Lesson[]; /** Others that had to change. */ others: Lesson[] }

/** Everyone else's places and options, worked out once and then tried many times. */
function prepare(s: School, changed: Lesson) {
  const before = s.lessons.find((l) => l.id === changed.id);
  const next: School = { ...s, lessons: before ? s.lessons.map((l) => (l === before ? changed : l)) : [...s.lessons, changed] };
  const table = new Table(next);
  const people = (l: Lesson) => [...l.groups.map((g) => `g${g}`), ...l.teachers.map((t) => `t${t}`)];
  const spotOf = (l: Lesson) => ({ slot: l.slot!, days: l.days, soft: 0, keys: table.keys(people(l), runFrom(next, l), l.days) });
  const pieces: Piece[] = [];
  for (const l of s.lessons) {
    if (l === before || !l.slot) continue;
    const p = pieceFor(next, table, l);
    const home = p.spots.find((x) => x.slot === l.slot && x.days === l.days) ?? spotOf(l);
    if (l.locked) { p.fixed = true; p.spots = [home]; }
    // Specials that a whole grade goes to at once keep their period. They may trade days.
    else if (look(s).subject.get(l.subject)?.special && together(s, l)) p.spots = p.spots.filter((x) => x.slot === l.slot);
    if (!p.spots.includes(home)) p.spots = [home, ...p.spots];
    for (const x of p.spots) if (x !== home) x.soft += 0.6;
    home.soft = 0;
    p.home = home;
    pieces.push(p);
  }
  // Teachers keep the lunch and planning they have now. If they had none, that's not this move's fault.
  const breaks = s.teachers.flatMap((t) => {
    const mine = s.lessons.filter((l) => l.slot && l.teachers.includes(t.id));
    const used: Piece[] = [];
    for (const p of breaksFor(next, table, t, next.lessons)) {
      const days = p.spots[0].days;
      const d = Math.log2(days & -days);
      const free = [lunchOf(s, t, d, mine).slot, ...freeSlots(s, t, d, mine)];
      const home = p.spots.find((x) => free.some((f) => f && x.slot === f.id) && !used.some((u) => u.home!.days & x.days && overlap(look(s).slot.get(u.home!.slot)!, look(s).slot.get(x.slot)!)));
      if (home) { p.home = home; used.push(p); }
    }
    return used;
  });
  const target: Piece = { ...pieceFor(next, table, changed), fixed: true };

  return (to: Lesson, tries = 8): Moved | null => {
    const spot = spotOf(to);
    let best: Moved | null = null;
    for (let seed = 1; seed <= tries; seed++) {
      table.clear();
      table.put(target, spot);
      const queue: Piece[] = [];
      for (const p of [...pieces, ...breaks]) {
        p.bumped = 0;
        p.tabu.clear();
        p.at = null;
        if (!table.hits(p, p.home!).includes(target)) table.put(p, p.home!); // two that already clash with each other stay as they are
        else if (p.fixed) return null;
        else queue.push(p);
      }
      const least = queue.filter((p) => p.lesson).length;
      if (settle(table, queue, random(seed), 300, 0.8).length) continue;
      const others = pieces.filter((p) => p.at !== p.home).map((p) => ({ ...p.lesson!, slot: p.at!.slot, days: p.at!.days }));
      if (!best || others.length < best.others.length) {
        const by = new Map([...others, to].map((l) => [l.id, l]));
        best = { lessons: next.lessons.map((l) => by.get(l.id) ?? l), others };
      }
      if (best.others.length <= least) break;
    }
    return best;
  };
}

/** Puts a changed lesson where it was asked to go and settles everyone else around it. */
export const fitAround = (s: School, changed: Lesson): Moved | null => prepare(s, changed)(changed);

export interface Choice {
  slot: string;
  /** Null: it can't go there. */
  result: Moved | null;
  why: string;
}

/** Why a lesson can't go somewhere, in words. */
function reason(s: School, l: Lesson, slot: string): string {
  const k = look(s);
  const run = slotsOf(s, { slot, len: l.len });
  if (run.length < l.len) return "It's a double period, and the day ends too soon.";
  for (const id of l.groups) {
    const g = k.group.get(id)!, grade = k.grade.get(g.grade);
    const lunch = grade && lunchSlot(s, grade);
    if (lunch && run.some((x) => x.id === lunch.id)) return `${g.name} is at lunch then.`;
  }
  if (run.some((x) => x.kind !== "class")) return "That isn't a class period.";
  for (const id of l.teachers) {
    const t = k.teacher.get(id);
    if (t) for (let d = 0; d < s.days; d++) if (has(l.days, d) && run.some((x) => isAway(t, x.id, d))) return `${t.name} isn't at school then.`;
  }
  const mine = { start: run[0].start, end: run[run.length - 1].end };
  const there = s.lessons.filter((o) => o.id !== l.id && o.slot && o.days & l.days && overlap(spanOf(s, o)!, mine) && (o.groups.some((g) => l.groups.includes(g)) || o.teachers.some((t) => l.teachers.includes(t))));
  const locked = there.find((o) => o.locked);
  if (locked) return `${nameOf(s, locked)} is locked there.`;
  const special = there.find((o) => k.subject.get(o.subject)?.special);
  if (special) return `${nameOf(s, special)} is then, and it can't move.`;
  return there.length ? `${nameOf(s, there[0])} is then, and there's nowhere else for it.` : "Someone would lose lunch or planning.";
}

/** Every other period for a lesson, with what would have to change. */
export function choicesFor(s: School, l: Lesson): Choice[] {
  const k = look(s);
  const table = new Table(s);
  const go = prepare(s, l);
  const can = new Set(spotsFor(s, table, l).filter((x) => x.days === l.days || count(l.days) === s.days).map((x) => x.slot));
  const grade = l.groups.length ? k.grade.get(k.group.get(l.groups[0])!.grade) : undefined;
  const bell = k.bell.get(grade?.bell ?? k.slot.get(l.slot ?? "")?.bell ?? s.bells[0]?.id ?? "");
  return (bell?.slots ?? []).filter((x) => x.kind !== "fixed" && x.id !== l.slot).map((x) => {
    const result = can.has(x.id) ? go({ ...l, slot: x.id }) : null;
    return { slot: x.id, result, why: result ? "" : reason(s, l, x.id) };
  });
}

/** Puts it there no matter what. The checker then says what is wrong. */
export const force = (s: School, changed: Lesson): Lesson[] => (s.lessons.some((l) => l.id === changed.id) ? s.lessons.map((l) => (l.id === changed.id ? changed : l)) : [...s.lessons, changed]);

/** What a class still has room for. */
export const openFor = (s: School, group: string, day: number) => {
  const k = look(s);
  const grade = k.grade.get(k.group.get(group)?.grade ?? "");
  const mine = s.lessons.filter((l) => l.slot && has(l.days, day) && l.groups.includes(group)).map((l) => spanOf(s, l)!);
  return grade ? classSlots(s, grade).filter((x) => !mine.some((m) => overlap(m, x))) : [];
};
