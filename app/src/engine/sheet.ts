import { BODY, BOLD } from "../fonts/widths";
import { APPLE, CENTER, hand, slicePath } from "../ui/apple";
import { columns } from "./layout";
import { qrRuns } from "./qr";
import { hostOf, inOrder } from "./duty";
import { formatDuration, formatTime } from "./time";
import type { Block, Schedule } from "./types";

// The page people print, pin up and send. It is drawn once, here, with whichever pen it is handed:
// a PDF, the browser's print page, or a picture. Points, from the top left of a US Letter page.

export const PAGE = { w: 612, h: 792 };
export const INK = "#16182B", SKY = "#A9DDFF", BUS = "#FFD02E", RED = "#E5342B", LEAF = "#1E9E5A", DIM = "#454A5E", LINE = "#CDD2DC";

export interface Look { fill?: string; stroke?: string; width?: number }
export interface Pen {
  /** Paths use only M, L, C and Z, with absolute positions. */
  shape(d: string, look: Look): void;
  /** Whatever `draw` draws, cut to the outline. */
  inside(d: string, draw: () => void): void;
  text(x: number, y: number, size: number, str: string, bold?: boolean, color?: string): void;
  link(x: number, y: number, w: number, h: number, url: string): void;
}

/** Unicode punctuation that the PDF's one-byte letters keep at other positions. */
const WIN: Record<string, number> = { "–": 150, "—": 151, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "…": 133, "€": 128, "™": 153, "Œ": 140, "œ": 156 };
export const winCode = (c: string) => WIN[c] ?? (c.codePointAt(0)! < 128 || (c.codePointAt(0)! > 159 && c.codePointAt(0)! < 256) ? c.codePointAt(0)! : 0);
export const inFont = (str: string) => [...str].every((c) => (BODY[winCode(c) - 32] ?? 0) > 0);
/** Letters from outside the font are guessed at: a full square for emoji and Chinese, less for the rest. */
export const measure = (str: string, size: number, bold = false) =>
  ([...str].reduce((w, c) => w + ((bold ? BOLD : BODY)[winCode(c) - 32] || (c.codePointAt(0)! > 0x2e80 ? 1200 : 640)), 0) * size) / 1000;

const n = (v: number) => +v.toFixed(2);
export const box = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}L${n(x + w)} ${n(y)}L${n(x + w)} ${n(y + h)}L${n(x)} ${n(y + h)}Z`;
/** A point at a clock angle: 0 is 12 o'clock. */
const at = (cx: number, cy: number, r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const; };
const arc = (cx: number, cy: number, r: number, from: number, to: number) => {
  const steps = Math.max(1, Math.ceil((to - from) / 45));
  const step = (to - from) / steps;
  const k = (4 / 3) * Math.tan((step * Math.PI) / 720);
  let d = "";
  for (let i = 0; i < steps; i++) {
    const a = from + i * step, b = a + step;
    const [x0, y0] = at(cx, cy, r, a), [x1, y1] = at(cx, cy, r, b);
    d += `C${n(x0 + k * (cy - y0))} ${n(y0 + k * (x0 - cx))} ${n(x1 - k * (cy - y1))} ${n(y1 - k * (x1 - cx))} ${n(x1)} ${n(y1)}`;
  }
  return d;
};
const circle = (cx: number, cy: number, r: number) => `M${n(cx)} ${n(cy - r)}${arc(cx, cy, r, 0, 360)}Z`;
const sector = (cx: number, cy: number, r: number, from: number, to: number) => { const [x, y] = at(cx, cy, r, from); return `M${n(cx)} ${n(cy)}L${n(x)} ${n(y)}${arc(cx, cy, r, from, to)}Z`; };
export const round = (x: number, y: number, w: number, h: number, r: number) => {
  const k = r * 0.4477;
  return `M${x + r} ${y}L${x + w - r} ${y}C${x + w - k} ${y} ${x + w} ${y + k} ${x + w} ${y + r}L${x + w} ${y + h - r}C${x + w} ${y + h - k} ${x + w - k} ${y + h} ${x + w - r} ${y + h}L${x + r} ${y + h}C${x + k} ${y + h} ${x} ${y + h - k} ${x} ${y + h - r}L${x} ${y + r}C${x} ${y + k} ${x + k} ${y} ${x + r} ${y}Z`;
};
/** Moves and resizes a drawing whose numbers all come in x, y pairs. */
const place = (d: string, x: number, y: number, k: number) => {
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (v) => `${n(+v * k + (i++ % 2 ? y : x))} `).replace(/ (?=[A-Z])| $/g, "");
};

/** A clock showing when something starts, with a slice that runs until it ends. The big one is a plain wall clock. */
function clock(pen: Pen, cx: number, cy: number, r: number, b: Block, big = false) {
  const m = (b.start % 60) * 6;
  const h = ((b.start / 60) % 12) * 30;
  const sweep = Math.min(b.end - b.start, 60) * 6;
  const hands = (deg: number, len: number, width: number) => { const [x, y] = at(cx, cy, len, deg); pen.shape(`M${n(cx)} ${n(cy)}L${n(x)} ${n(y)}`, { stroke: INK, width }); };
  pen.shape(circle(cx, cy, r), big ? { fill: "#FFFFFF" } : { fill: "#FFFFFF", stroke: INK, width: Math.max(1, r * 0.055) });
  if (!big) pen.shape(sweep >= 360 ? circle(cx, cy, r * 0.86) : sector(cx, cy, r * 0.86, m, m + sweep), { fill: b.color });
  for (let i = 0; i < (big ? 60 : 12); i++) {
    const hour = !big || i % 5 === 0;
    const [x0, y0] = at(cx, cy, r * 0.93, i * (big ? 6 : 30)), [x1, y1] = at(cx, cy, r * (hour ? (big ? 0.84 : 0.76) : 0.89), i * (big ? 6 : 30));
    pen.shape(`M${n(x0)} ${n(y0)}L${n(x1)} ${n(y1)}`, { stroke: INK, width: r * (big ? (hour ? 0.034 : 0.013) : 0.05) });
  }
  if (big) {
    const size = r * 0.2;
    for (let i = 1; i <= 12; i++) { const [x, y] = at(cx, cy, r * 0.71, i * 30); pen.text(x - measure(`${i}`, size, true) / 2, y + size * 0.35, size, `${i}`, true, INK); }
  }
  hands(h, r * (big ? 0.36 : 0.42), r * (big ? 0.085 : 0.13));
  hands(m, r * (big ? 0.57 : 0.7), r * (big ? 0.06 : 0.09));
  pen.shape(circle(cx, cy, r * (big ? 0.07 : 0.09)), { fill: big ? RED : INK });
}

function appleClock(pen: Pen, cx: number, cy: number, r: number, first: Block) {
  const k = r / 178;
  const leaf = (d: string, dy: number) => place(d, cx - 200 * k, cy - (206 - dy) * k, k);
  pen.shape(leaf("M200 34C198 14 204 4 216 0", 4), { stroke: INK, width: 11 * k });
  pen.shape(leaf("M192 26C164 28 144 16 138 -8C168 -10 188 2 192 26Z", 10), { fill: LEAF });
  pen.shape(circle(cx, cy, r * 1.03), { fill: "#FFFFFF" });
  pen.shape(circle(cx, cy, r), { fill: RED });
  clock(pen, cx, cy, r * 0.87, first, true);
}

export function logo(pen: Pen, x: number, y: number, size: number) {
  const k = size / 512;
  const p = (d: string) => place(d, x, y, k);
  pen.shape(p("M258 172C254 138 262 104 288 82"), { stroke: INK, width: 22 * k });
  pen.shape(p("M248 118C196 122 158 96 150 44C204 38 244 66 248 118Z"), { fill: LEAF });
  pen.shape(p(APPLE), { fill: RED });
  pen.inside(p(APPLE), () => pen.shape(p(slicePath(0, 120)), { fill: BUS }));
  pen.shape(p(`M${hand(0, 112)}L${CENTER.join(" ")}`), { stroke: "#FFFFFF", width: 30 * k });
  pen.shape(p(`M${CENTER.join(" ")}L${hand(120, 84)}`), { stroke: "#FFFFFF", width: 30 * k });
  pen.shape(circle(x + CENTER[0] * k, y + CENTER[1] * k, 25 * k), { fill: "#FFFFFF" });
}

/** The words, shrunk to fit, on two lines once shrinking would make them hard to read. */
export function fit(str: string, width: number, big: number, small: number, lines: number): { size: number; lines: string[] } {
  const full = measure(str, 1, true);
  if (full * big <= width) return { size: big, lines: [str] };
  if (full * small <= width) return { size: Math.floor((width / full) * 2) / 2, lines: [str] };
  const cut = (s: string, size: number) => {
    const c = [...s];
    if (measure(s, size, true) <= width) return s;
    while (c.length && measure(`${c.join("")}…`, size, true) > width) c.pop();
    return `${c.join("").trimEnd()}…`;
  };
  if (lines > 1) {
    const words = str.split(/\s+/);
    for (let size = big; size >= small; size--) {
      let i = 0;
      while (i < words.length && measure(words.slice(0, i + 1).join(" "), size, true) <= width) i++;
      const rest = words.slice(i).join(" ");
      if (i && measure(rest, size, true) <= width) return { size, lines: [words.slice(0, i).join(" "), rest] };
      if (i && size - 1 < small) return { size, lines: [words.slice(0, i).join(" "), cut(rest, size)] };
    }
  }
  return { size: small, lines: [cut(str, small)] };
}

/** Longer classes get taller rows, but nothing gets too short to read. */
export function rowHeights(lengths: number[], room: number, extra: number[] = lengths.map(() => 0)): number[] {
  const min = Math.min(44, (room - extra.reduce((a, b) => a + b, 0)) / lengths.length);
  const max = 104;
  const tall = (k: number) => lengths.map((l, i) => Math.min(max, Math.max(min + extra[i], l * k)));
  let lo = 0, hi = 60;
  for (let i = 0; i < 40; i++) {
    const k = (lo + hi) / 2;
    if (tall(k).reduce((a, b) => a + b, 0) > room) hi = k; else lo = k;
  }
  return tall(lo);
}

const STRIP = 140, AXIS = 70, LEFT = 160, NAME = 268, RIGHT = 580, TOP = 136, FOOT = 634, PER_PAGE = 15, DUTY = 15;

/** Draws the schedule, asking for a new pen at the start of every page. */
export function drawSheet(s: Schedule, h24: boolean, link: string, newPage: () => Pen) {
  const during = new Map<Block, Block[]>();
  const all: Block[] = [];
  for (const b of inOrder(s.blocks)) {
    const host = hostOf(b, s.blocks);
    if (host) during.set(host, [...(during.get(host) ?? []), b]); else all.push(b);
  }
  const pages = Math.max(1, Math.ceil((all.length + (s.blocks.length - all.length) * 0.45) / PER_PAGE));
  const per = Math.ceil(all.length / pages);
  const code = qrRuns(link);
  const time = (m: number) => { const [clockText, half = ""] = formatTime(m, h24).split(" "); return { clockText, half }; };

  for (let p = 0; p < pages; p++) {
    const pen = newPage();
    const blocks = all.slice(p * per, (p + 1) * per);
    const right = (y: number, size: number, str: string, color: string, bold = false) => pen.text(RIGHT - measure(str, size, bold), y, size, str, bold, color);

    // The day's name
    pen.shape(box(0, 0, PAGE.w, TOP), { fill: SKY });
    const title = fit(s.name, RIGHT - LEFT, 46, 30, 2);
    const two = title.lines.length > 1;
    title.lines.forEach((l, i) => pen.text(LEFT, two ? 48 + i * title.size * 1.02 : 74, title.size, l, true, INK));
    if (all.length) {
      pen.text(LEFT, two ? 58 + title.size * 1.02 + 16 : 104, 18, `${formatTime(all[0].start, h24)} to ${formatTime(Math.max(...all.map((b) => b.end)), h24)}`, false, INK);
      if (pages > 1) right(two ? 58 + title.size * 1.02 + 16 : 104, 14, `Page ${p + 1} of ${pages}`, INK);
    }

    // The day itself
    const heights = blocks.length ? rowHeights(blocks.map((b) => b.end - b.start), FOOT - TOP, blocks.map((b) => (during.get(b)?.length ?? 0) * DUTY)) : [];
    let y = TOP;
    blocks.forEach((b, i) => {
      const h = heights[i];
      const mid = y + h / 2;
      pen.shape(box(0, y + (i ? 1.5 : 0), STRIP, h - (i ? 1.5 : 0) - 1.5), { fill: b.color });
      const duties = during.get(b) ?? [];
      const strip = columns(duties);
      for (const { block: d, col, cols } of strip) {
        // A tab on the color block, as far down as the duty is into the class.
        const k = (h - 3) / (b.end - b.start), w = 30 / cols;
        const tall = Math.max(4, (Math.min(d.end, b.end) - Math.max(d.start, b.start)) * k);
        const from = Math.min(y + 1.5 + Math.max(0, d.start - b.start) * k, y + h - 1.5 - tall);
        pen.shape(box(STRIP - 31.5 + col * w, from - 1.5, w + 1.5, tall + 3), { fill: "#FFFFFF" });
        pen.shape(box(STRIP - 30 + col * w, from, w - (col < cols - 1 ? 1.5 : 0), tall), { fill: d.color });
      }
      clock(pen, AXIS, mid, Math.min(31, h / 2 - 5), b);
      const big = Math.min(25, Math.max(15, h * 0.42)), small = Math.min(12.5, Math.max(9.5, h * 0.24));
      const { clockText, half } = time(b.start);
      const base = mid + big * 0.35 - small * 0.62;
      pen.text(LEFT, base, big, clockText, true, INK);
      if (half) pen.text(LEFT + measure(clockText, big, true) + 3, base, small, half, true, INK);
      pen.text(LEFT, base + small * 1.28, small, `to ${formatTime(b.end, h24)}`, false, DIM);
      const long = formatDuration(b.end - b.start);
      const name = fit(b.name, RIGHT - NAME - measure(long, 13) - 14, Math.min(26, Math.max(15, (h - duties.length * DUTY) * 0.44)), 15, h - duties.length * DUTY >= 42 ? 2 : 1);
      const up = mid - (duties.length * DUTY) / 2;
      name.lines.forEach((l, j) => pen.text(NAME, up + name.size * 0.35 + (j - (name.lines.length - 1) / 2) * name.size * 1.12, name.size, l, true, INK));
      right(up + 4.5, 13, long, DIM);
      duties.forEach((d, j) => {
        const line = up + (name.lines.length * name.size * 1.12) / 2 + 11 + j * DUTY;
        const when = `${formatTime(d.start, h24)} to ${formatTime(d.end, h24)}`;
        const [what] = fit(d.name, RIGHT - NAME - 24 - measure(when, 12), 12.5, 12.5, 1).lines;
        pen.shape(circle(NAME + 5, line - 4, 5), { fill: d.color, stroke: INK, width: 0.8 });
        pen.text(NAME + 16, line, 12.5, what, true, INK);
        pen.text(NAME + 22 + measure(what, 12.5, true), line, 12, when, false, DIM);
      });
      y += h;
      if (i < blocks.length - 1 || y < FOOT - 1) pen.shape(`M${LEFT} ${n(y)}L${RIGHT} ${n(y)}`, { stroke: LINE, width: 0.75 });
    });
    if (FOOT - y > 84) {
      pen.text(LEFT, y + 28, 13, "Notes", true, INK);
      for (let line = y + 54; line < FOOT - 16; line += 27) pen.shape(`M${LEFT} ${n(line)}L${RIGHT} ${n(line)}`, { stroke: LINE, width: 0.75 });
    }

    // What someone without the app can do with it
    pen.shape(box(0, FOOT, PAGE.w, PAGE.h - FOOT), { fill: BUS });
    const scan = code && code.size <= 121;
    if (scan) {
      const size = 106, x0 = AXIS - size / 2, y0 = (FOOT + PAGE.h) / 2 - size / 2, k = size / code.size, edge = Math.max(8, k * 4);
      pen.shape(round(x0 - edge, y0 - edge, size + edge * 2, size + edge * 2, 9), { fill: "#FFFFFF" });
      pen.shape(code.runs.map(([x, yy, w]) => box(x0 + x * k, y0 + yy * k, w * k, k * 1.02)).join(""), { fill: INK });
      pen.link(0, FOOT, PAGE.w, 88, link);
      pen.text(LEFT, FOOT + 38, 25, "Scan to see how long is left", true, INK);
      pen.text(LEFT, FOOT + 58, 13, "Your phone shows which class is on now and the minutes to go.", false, INK);
      pen.text(LEFT, FOOT + 75, 13, "It opens in the browser, with nothing to install.", false, INK);
    } else {
      pen.text(LEFT, FOOT + 44, 25, "Fix the schedule in two minutes", true, INK);
      pen.text(LEFT, FOOT + 66, 13, "Late starts, assemblies, drills and early release.", false, INK);
    }
    pen.shape(`M${LEFT} ${FOOT + 92}L${RIGHT} ${FOOT + 92}`, { stroke: INK, width: 1 });
    pen.shape(round(LEFT, FOOT + 101, 42, 42, 9), { fill: "#FFFFFF" }); // a yellow slice needs its own ground on a yellow page
    logo(pen, LEFT, FOOT + 101.7, 42);
    pen.text(LEFT + 52, FOOT + 118, 16, "Want one for your classroom?", true, INK);
    pen.text(LEFT + 52, FOOT + 135, 12.5, "Make yours at ischeduledu.app. It's free, with no account.", false, INK);
    right(FOOT + 118, 16, "EDU", INK, true);
    pen.text(RIGHT - measure("EDU", 16, true) - measure("iSchedul", 16), FOOT + 118, 16, "iSchedul", false, INK);
    pen.link(LEFT, FOOT + 94, RIGHT - LEFT, 54, "https://ischeduledu.app/");
    if (all[0]) appleClock(pen, AXIS, 74, 50, all[0]);
  }
}
