import { hostOf, inOrder, mainOf, roleOf } from "./duty";
import { formatDuration, formatRange, formatTime } from "./time";
import { PALETTE, uid, type Block, type Minutes } from "./types";

export interface FixedEvent {
  id?: string;
  name: string;
  start: Minutes;
  end: Minutes;
  color?: string;
  alert?: boolean;
  duty?: Block["duty"];
}

export interface ClassSlot {
  id?: string;
  duty?: Block["duty"];
  name?: string;
  color?: string;
  alert?: boolean;
  /** Share of the time compared with the others. Default 1: equal classes. */
  weight?: number;
}

export interface BuildInput {
  start: Minutes;
  end: Minutes;
  /** One entry per class, in order. */
  classes: ClassSlot[];
  fixed: FixedEvent[];
  /** Minutes between back-to-back classes. */
  passing: number;
  /**
   * true: every class gets the same total time, and may be split around a fixed event.
   * false: no class is split; lengths are as even as the gaps allow.
   */
  split: boolean;
}

export interface BuildResult {
  blocks: Block[];
  errors: string[];
  notes: string[];
  /** Total minutes each class received, in order. */
  lengths: number[];
}

type Span = { start: Minutes; end: Minutes };
type Piece = Span & { cls: number };

/** Whole minutes in proportion to the weights. Spare minutes go to the earliest classes. */
function share(total: number, weights: number[]): number[] {
  const n = weights.length;
  const sum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => 1 + ((total - n) * w) / sum); // everyone gets at least a minute
  const out = exact.map((x) => Math.floor(x + 1e-9));
  const spare = total - out.reduce((a, b) => a + b, 0);
  exact
    .map((x, i) => ({ i, left: x - out[i] }))
    .sort((a, b) => (Math.abs(b.left - a.left) > 1e-6 ? b.left - a.left : a.i - b.i))
    .slice(0, spare)
    .forEach(({ i }) => out[i]++);
  return out;
}

/** The day minus everything fixed. Overlapping fixed events are only counted once. */
function openTime(start: Minutes, end: Minutes, fixed: Span[]): Span[] {
  const out: Span[] = [];
  let at = start;
  for (const f of [...fixed].sort((a, b) => a.start - b.start)) {
    if (f.end <= at || f.start >= end) continue;
    if (f.start > at) out.push({ start: at, end: f.start });
    at = Math.max(at, f.end);
  }
  if (at < end) out.push({ start: at, end });
  return out;
}

function pour(open: Span[], lengths: number[], passing: number) {
  const pieces: Piece[] = [];
  let s = 0;
  let at = open[0].start;
  let gaps = 0;
  lengths.forEach((len, cls) => {
    let need = len;
    while (need > 0 && s < open.length) {
      if (at >= open[s].end) {
        s++;
        if (s < open.length) at = open[s].start;
        continue;
      }
      const take = Math.min(need, open[s].end - at);
      pieces.push({ cls, start: at, end: at + take });
      at += take;
      need -= take;
    }
    if (cls < lengths.length - 1 && s < open.length && at < open[s].end) {
      const gap = Math.min(passing, open[s].end - at);
      at += gap;
      gaps += gap;
    }
  });
  return { pieces, gaps };
}

function fillSplit(open: Span[], weights: number[], passing: number): Piece[] | null {
  const n = weights.length;
  const free = open.reduce((t, s) => t + s.end - s.start, 0);
  // How many passing gaps are needed depends on where classes land, so look for an amount that adds up.
  let best: { pieces: Piece[]; spare: number } | null = null;
  for (let g = 0; g <= passing * (n - 1); g++) {
    if (free - g < n) break;
    const r = pour(open, share(free - g, weights), passing);
    const spare = g - r.gaps;
    if (spare === 0) return r.pieces;
    if (spare > 0 && (!best || spare < best.spare)) best = { pieces: r.pieces, spare };
  }
  if (!best) return null;
  // At most a few minutes are left over: they go to the last class.
  best.pieces[best.pieces.length - 1].end += best.spare;
  return best.pieces;
}

/** Keeps every class in one piece: tries each way to deal the classes, in order, into the open gaps. */
function fillWhole(open: Span[], weights: number[], passing: number): Piece[] | null {
  const n = weights.length;
  const free = open.reduce((t, s) => t + s.end - s.start, 0);
  const sum = weights.reduce((a, b) => a + b, 0);
  type Plan = { cost: number; pieces: Piece[] };
  // best[k]: the first k classes placed in the gaps seen so far, closest to their fair length.
  let best: (Plan | null)[] = [{ cost: 0, pieces: [] }, ...Array(n).fill(null)];
  for (const gap of open) {
    // Time nobody teaches in counts against a plan as much as a class that far from its fair length.
    const next = best.map((b) => b && { ...b, cost: b.cost + (gap.end - gap.start) ** 2 });
    for (let k = 0; k < n; k++) {
      const before = best[k];
      if (!before) continue;
      for (let j = k + 1; j <= n; j++) {
        const count = j - k;
        const room = gap.end - gap.start - passing * (count - 1);
        if (room < count) break;
        let { cost } = before;
        let at = gap.start;
        const pieces = share(room, weights.slice(k, j)).map((len, i) => {
          cost += (len - (free * weights[k + i]) / sum) ** 2;
          const piece = { cls: k + i, start: at, end: at + len };
          at += len + passing;
          return piece;
        });
        if (!next[j] || cost < next[j]!.cost - 1e-9) next[j] = { cost, pieces: [...before.pieces, ...pieces] };
      }
    }
    best = next;
  }
  return best[n]?.pieces ?? null;
}

export function buildDay(input: BuildInput): BuildResult {
  const { start, end, classes, passing, split } = input;
  const n = classes.length;
  const fail = (...errors: string[]): BuildResult => ({ blocks: [], errors, notes: [], lengths: [] });
  if (end <= start) return fail("The day has to end after it starts.");

  const errors: string[] = [];
  for (const f of input.fixed) {
    if (f.end <= f.start) errors.push(`${f.name.trim() || "A fixed event"} needs an end time after its start.`);
  }
  if (errors.length) return fail(...errors);

  const notes: string[] = [];
  const fixed = [...input.fixed].sort((a, b) => a.start - b.start);
  fixed.forEach((f, i) => {
    const label = f.name.trim() || "A fixed event";
    if (f.end <= start || f.start >= end) notes.push(`${label} is outside the school day, so it doesn't use class time.`);
    const clash = fixed.slice(0, i).find((o) => o.end > f.start);
    if (clash) notes.push(`${label} overlaps ${clash.name.trim() || "another fixed event"}.`);
  });

  const blocks: Block[] = fixed.map((f) => ({
    id: f.id ?? uid(),
    name: f.name.trim() || "Event",
    start: f.start,
    end: f.end,
    color: f.color ?? "#C3C8D4",
    alert: f.alert ?? true,
    pinned: true,
    ...(f.duty ? { duty: f.duty } : {}),
  }));

  const lengths = classes.map(() => 0);
  if (n) {
    const open = openTime(start, end, fixed);
    const free = open.reduce((t, s) => t + s.end - s.start, 0);
    const pieces = free > 0 ? (split ? fillSplit : fillWhole)(open, classes.map((c) => c.weight ?? 1), passing) : null;
    if (!pieces) {
      return fail(
        `There isn't room for ${n} ${n === 1 ? "class" : "classes"}: only ${formatDuration(free)} is open` +
          (passing ? `, with ${passing} min between classes.` : "."),
      );
    }
    const seen = new Set<number>();
    for (const p of pieces) {
      const c = classes[p.cls];
      const name = c.name?.trim() || `Period ${p.cls + 1}`;
      lengths[p.cls] += p.end - p.start;
      blocks.push({
        id: seen.has(p.cls) ? uid() : c.id ?? uid(),
        name: seen.has(p.cls) ? `${name} (continued)` : name,
        start: p.start,
        end: p.end,
        color: c.color ?? PALETTE[p.cls % (PALETTE.length - 1)].hex,
        alert: c.alert ?? true,
        ...(c.duty ? { duty: c.duty } : {}),
      });
      seen.add(p.cls);
    }
    if (!split) {
      for (const g of open) {
        if (g.end - g.start >= 10 && !pieces.some((p) => p.start < g.end && g.start < p.end)) {
          notes.push(`${formatRange(g.start, g.end)} is empty. Splitting a class would use it.`);
        }
      }
    }
    if (split) {
      for (const p of pieces) {
        const mins = p.end - p.start;
        if (mins < 10 && mins < lengths[p.cls]) {
          const name = classes[p.cls].name?.trim() || `Period ${p.cls + 1}`;
          notes.push(`${name} gets a short ${mins} min piece at ${formatTime(p.start)}. Keeping classes whole avoids this.`);
        }
      }
    }
  }
  blocks.sort((a, b) => a.start - b.start || a.end - b.end);
  return { blocks, errors: [], notes, lengths };
}

/** Which classes were cut in two, and around what. */
export function splits(blocks: Block[]): string[] {
  const sets = blocks.filter((b) => b.pinned);
  const runs: Block[][] = [];
  for (const b of blocks.filter((x) => !x.pinned)) {
    const run = runs[runs.length - 1];
    if (run && b.name === `${run[0].name} (continued)`) run.push(b); else runs.push([b]);
  }
  return runs.filter((r) => r.length > 1).map((r) => {
    const mins = r.map((b) => `${b.end - b.start} min`);
    const around = sets.filter((s) => s.start >= r[0].end && s.end <= r[r.length - 1].start).map((s) => s.name);
    return `${r[0].name} is split around ${around.join(" and ")}: ${mins.length === 2 ? `${mins[0]} before, ${mins[1]} after` : mins.join(", then ")}.`;
  });
}

const STAYS = /\b(lunch|recess|brunch|breakfast|nutrition|assembly|dismissal|drill|break|elective|specials?)\b/i;
export const looksPinned = (b: Block) => b.pinned ?? STAYS.test(b.name);

/** Re-fit a day into new hours: pinned blocks keep their times, everything else shares what is left. Duties go with their class. */
export function refit(blocks: Block[], opt: Parameters<typeof refitClasses>[1]): BuildResult {
  const main = mainOf(blocks);
  // A duty with no class around it, like the bus line, keeps its time and never becomes a class.
  const alone = main.filter((b) => roleOf(b, blocks) !== "class").map((b) => b.id);
  const r = refitClasses(main, { ...opt, pinned: new Set([...opt.pinned, ...alone]) });
  if (r.errors.length) return r;
  const added: Block[] = [];
  for (const d of blocks) {
    if (main.includes(d) || opt.skip.has(d.id)) continue;
    const duty = roleOf(d, blocks) as "me" | "all"; // in a shorter class it might not look like one any more
    if (opt.pinned.has(d.id)) {
      const start = Math.max(d.start, opt.start), end = Math.min(d.end, opt.end);
      if (end > start) added.push({ ...d, duty, start, end });
      continue;
    }
    const was = hostOf(d, blocks)!;
    const host = r.blocks.find((b) => b.id === was.id) ?? r.blocks.find((b) => b.name === was.name.replace(/ \(continued\)$/, ""));
    if (!host) {
      r.notes.push(`${d.name} was during ${was.name}, so it's left out too.`);
      continue;
    }
    const long = d.end - d.start;
    const inside = d.end <= was.end;
    let start = Math.max(0, host.start + d.start - was.start);
    if (inside) start = Math.min(start, Math.max(host.start, host.end - long));
    added.push({ ...d, duty, start, end: inside ? Math.min(start + long, host.end) : Math.min(1440, start + long) });
  }
  return { ...r, blocks: inOrder([...r.blocks, ...added]) };
}

function refitClasses(
  blocks: Block[],
  opt: { start: Minutes; end: Minutes; pinned: Set<string>; skip: Set<string>; add: FixedEvent[]; split: boolean; passing: number },
): BuildResult {
  const kept = blocks.filter((b) => !opt.skip.has(b.id));
  const fixed: FixedEvent[] = [...opt.add];
  const classes: ClassSlot[] = [];
  const slots = new Map<string, ClassSlot>();
  for (const b of kept) {
    if (opt.pinned.has(b.id)) {
      const s = Math.max(b.start, opt.start);
      const e = Math.min(b.end, opt.end);
      if (e > s) fixed.push({ ...b, start: s, end: e });
      continue;
    }
    const name = b.name.replace(/ \(continued\)$/, "");
    const first = name !== b.name ? slots.get(name) : undefined;
    if (first) {
      first.weight! += b.end - b.start; // second half of a class already counted
      continue;
    }
    // Classes keep their proportions: a 10-minute homeroom doesn't grow into a full period.
    const slot = { id: b.id, name, color: b.color, alert: b.alert, duty: b.duty, weight: b.end - b.start };
    slots.set(name, slot);
    classes.push(slot);
  }
  return buildDay({ start: opt.start, end: opt.end, classes, fixed, passing: opt.passing, split: opt.split });
}

/** The most common gap between neighbouring blocks: the school's passing time. */
export function usualGap(blocks: Block[]): number {
  const tally = new Map<number, number>();
  const s = mainOf(blocks).sort((a, b) => a.start - b.start);
  for (let i = 1; i < s.length; i++) {
    const g = s[i].start - s[i - 1].end;
    if (g >= 0 && g <= 15) tally.set(g, (tally.get(g) ?? 0) + 1);
  }
  return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}
