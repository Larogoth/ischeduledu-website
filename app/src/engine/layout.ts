import type { Block, Minutes } from "./types";

export interface Placed {
  block: Block;
  col: number;
  cols: number;
}

/** Side-by-side columns for overlapping blocks, using no more columns than are needed at once. */
export function columns(blocks: Block[]): Placed[] {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let group: Placed[] = [];
  let ends: Minutes[] = [];
  const close = () => {
    for (const p of group) p.cols = ends.length;
    out.push(...group);
    group = [];
    ends = [];
  };
  for (const block of sorted) {
    if (group.length && block.start >= Math.max(...ends)) close();
    let col = ends.findIndex((e) => e <= block.start);
    if (col < 0) col = ends.length;
    ends[col] = block.end;
    group.push({ block, col, cols: 1 });
  }
  close();
  return out;
}

export interface Scale {
  from: Minutes;
  to: Minutes;
  height: number;
  y(m: number): number;
}

/**
 * A time axis that stretches only where it has to: every block is at least `min` px tall, so a
 * 5-minute homeroom is readable, and y() stays exact, so the "now" line is always right.
 */
export function elasticScale(blocks: Block[], from: Minutes, to: Minutes, perMin: number, min: number): Scale {
  const marks = [...new Set([from, to, ...blocks.flatMap((b) => [b.start, b.end])])]
    .filter((m) => m >= from && m <= to)
    .sort((a, b) => a - b);
  const size = marks.slice(1).map((m, i) => (m - marks[i]) * perMin);
  for (const b of blocks) {
    const inside = size.map((_, i) => i).filter((i) => marks[i] >= b.start && marks[i + 1] <= b.end);
    const tall = inside.reduce((t, i) => t + size[i], 0);
    if (tall > 0 && tall < min) for (const i of inside) size[i] *= min / tall;
  }
  const at = [0];
  for (const s of size) at.push(at[at.length - 1] + s);
  return {
    from,
    to,
    height: at[at.length - 1],
    y(m) {
      const t = Math.min(Math.max(m, from), to);
      let i = 0;
      while (i < size.length - 1 && t > marks[i + 1]) i++;
      const span = marks[i + 1] - marks[i];
      return at[i] + (span ? ((t - marks[i]) / span) * size[i] : 0);
    },
  };
}
