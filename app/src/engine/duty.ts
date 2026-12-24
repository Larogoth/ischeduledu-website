import type { Block, Schedule } from "./types";

// A duty is something short that happens during a class: bathroom duty, a pull-out group, announcements.
// The class stays the main event. "me" duties are for the teacher's own eyes; "all" are for students too.

export type Role = "class" | "me" | "all";

/** Things students take part in, so hiding them would be wrong. "Lunch duty" is still the teacher's. */
const FOR_ALL = /\b(lunch|recess|brunch|breakfast|snack|break|nutrition|assembly|announcements?|pledge|drill|dismissal)\b/i;
const FOR_ME = /\b(duty|duties|meeting|conference|call|supervision|monitor(ing)?|coverage|planning)\b/i;

const length = (b: Block) => b.end - b.start;
const shared = (a: Block, b: Block) => Math.min(a.end, b.end) - Math.max(a.start, b.start);

/** What a block is, given the day around it. The teacher's own choice comes first. */
export function roleOf(b: Block, day: Block[]): Role {
  if (b.duty) return b.duty === "no" ? "class" : b.duty;
  const inside = day.some((o) => o !== b && o.duty !== "me" && o.duty !== "all" && length(o) >= length(b) * 2 && shared(o, b) * 2 >= length(b));
  return !inside || length(b) <= 0 ? "class" : FOR_ALL.test(b.name) && !FOR_ME.test(b.name) ? "all" : "me";
}

export const isDuty = (b: Block, day: Block[]) => roleOf(b, day) !== "class";

/** The class a duty belongs to: the one it shares the most time with. Null for a class, or a duty on its own. */
export function hostOf(b: Block, day: Block[]): Block | null {
  if (!isDuty(b, day)) return null;
  let best: Block | null = null;
  for (const o of day) if (o !== b && shared(o, b) > (best ? shared(best, b) : 0) && !isDuty(o, day)) best = o;
  return best;
}

/** Everything that isn't tucked inside a class. */
export const mainOf = (day: Block[]) => day.filter((b) => !hostOf(b, day));

/** In the order they happen, with a class before the duties inside it. */
export function inOrder(day: Block[]): Block[] {
  const duty = new Map(day.map((b) => [b, isDuty(b, day) ? 1 : 0]));
  return [...day].sort((a, b) => a.start - b.start || duty.get(a)! - duty.get(b)! || a.end - b.end);
}

/** Writes down what was worked out, so a duty stays one when the times around it change. */
export const settled = (day: Block[]): Block[] =>
  day.map((b) => { const role = roleOf(b, day); return role === "class" || b.duty ? b : { ...b, duty: role }; });

export const hasMine = (day: Block[]) => day.some((b) => roleOf(b, day) === "me");

/** The day as students may see it. What's left keeps the role it had. */
export const forStudents = (day: Block[]): Block[] =>
  day.flatMap((b) => {
    const role = roleOf(b, day);
    return role === "me" ? [] : role === "all" ? [{ ...b, duty: "all" as const }] : [b];
  });
export const studentCopy = (s: Schedule): Schedule => (hasMine(s.blocks) ? { ...s, blocks: forStudents(s.blocks) } : s);
