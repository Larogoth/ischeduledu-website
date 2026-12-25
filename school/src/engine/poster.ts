import type { Drawing, Size } from "../../../app/src/engine/pdf";
import { DIM, INK, LINE, BUS, SKY, box, inFont, logo, measure, round, type Pen } from "../../../app/src/engine/sheet";
import { formatRange } from "../../../app/src/engine/time";
import { board, colorOf, gradeColor, sameDays, type BoardRow, type Section } from "./days";
import type { School } from "./types";

// The whole school on one page, to pin up in the office. Sideways, with as many pages as it takes to stay readable.

export const LETTER: Size = { w: 792, h: 612 }, BIG: Size = { w: 1224, h: 792 };

/** Shrinks words to fit, and shortens them once they'd be too small to read. */
function line(pen: Pen, x: number, y: number, w: number, size: number, small: number, str: string, bold: boolean, color = INK) {
  const at = Math.min(size, (w / measure(str, 1, bold)) || size);
  let text = str, use = at;
  if (at < small) {
    use = small;
    const c = [...str];
    while (c.length > 1 && measure(`${c.join("")}…`, small, bold) > w) c.pop();
    text = `${c.join("").trimEnd()}…`;
  }
  pen.text(x + (w - measure(text, use, bold)) / 2, y + use * 0.35, use, text, bold, color);
}

interface Chunk { sec: Section; rows: BoardRow[]; first: boolean }

export function drawPoster(s: School, by: "teacher" | "class", size: Size, h24 = false): Drawing {
  return (newPage) => {
    const k = size.w / LETTER.w > 1.3 ? 1.35 : 1;
    const edge = 22 * k, top = 58 * k, foot = 30 * k, name = 92 * k, head = 30 * k, gap = 12 * k;
    const room = size.h - top - foot;
    // Rows stay tall enough to read from a step away.
    const least = 21 * k, most = 40 * k;
    for (const { days, label } of sameDays(s, (d) => JSON.stringify(board(s, by, d).map((x) => x.rows.map((r) => r.cells.map((c) => [c.part.start, c.part.name, c.part.who])))))) {
      const sections = board(s, by, days[0]);
      const pages: Chunk[][] = [[]];
      let left = room;
      for (const sec of sections) {
        for (let i = 0; i < sec.rows.length;) {
          if (left < head + gap + least * Math.min(3, sec.rows.length - i) && pages[pages.length - 1].length) { pages.push([]); left = room; }
          const n = Math.min(sec.rows.length - i, Math.max(1, Math.floor((left - head - gap) / least)));
          pages[pages.length - 1].push({ sec, rows: sec.rows.slice(i, i + n), first: i === 0 });
          left -= head + gap + n * least;
          i += n;
        }
      }
      pages.filter((p) => p.length).forEach((chunks, page, all) => {
        const pen = newPage();
        pen.shape(box(0, 0, size.w, top - 12 * k), { fill: SKY });
        logo(pen, edge, 6 * k, 34 * k);
        const title = [s.name.trim() || "Our school", label].filter(Boolean).join(", ");
        pen.text(edge + 44 * k, 30 * k, Math.min(22 * k, (size.w * 0.5) / measure(title, 1, true)), title, true, INK);
        // Which color is which grade
        let x = size.w - edge;
        const note = [by === "teacher" ? "By teacher" : "By class", all.length > 1 ? `page ${page + 1} of ${all.length}` : ""].filter(Boolean).join(", ");
        pen.text(x - measure(note, 10 * k), 16 * k, 10 * k, note, false, INK);
        for (const g of [...s.grades].reverse()) {
          const short = g.name.replace(/ grade$/i, "").replace(/^Kindergarten$/i, "K"), w = measure(short, 10 * k, true) + 16 * k;
          x -= w;
          if (x < size.w * 0.56) break;
          pen.shape(round(x, 25 * k, 9 * k, 9 * k, 2 * k), { fill: gradeColor(s, g.id), stroke: INK, width: 0.5 });
          pen.text(x + 12 * k, 33.3 * k, 10 * k, short, true, INK);
        }
        const rows = chunks.reduce((n, c) => n + c.rows.length, 0);
        const tall = Math.min(most, (room - chunks.length * (head + gap)) / rows);
        let y = top;
        for (const { sec, rows } of chunks) {
          const wide = (size.w - edge * 2 - name) / sec.columns.length;
          if (sec.title) { const at = Math.min(11.5 * k, (name - 8 * k) / measure(sec.title, 1, true)); pen.text(edge, y + head / 2 + at * 0.35, at, sec.title, true, DIM); }
          sec.columns.forEach((c, i) => {
            line(pen, edge + name + i * wide, y + 9 * k, wide - 4, 11 * k, 6 * k, c.name, true);
            line(pen, edge + name + i * wide, y + 21 * k, wide - 4, 8 * k, 5 * k, formatRange(c.start, c.end, h24).replace(/ (AM|PM)/g, ""), false, DIM);
          });
          y += head;
          for (const r of rows) {
            pen.shape(`M${edge} ${y}L${size.w - edge} ${y}`, { stroke: LINE, width: 0.6 });
            const label = Math.min(11.5 * k, tall * 0.5, (name - 8 * k) / measure(r.name, 1, true));
            pen.text(edge, y + tall / 2 + label * 0.35, label, r.name, true, INK);
            // Two things in one column share its height.
            const stack = new Map<number, number>();
            for (const c of r.cells) stack.set(c.col, (stack.get(c.col) ?? 0) + 1);
            const seen = new Map<number, number>();
            for (const { part, col, span, time } of r.cells) {
              if (part.kind === "nothing") continue;
              const n = stack.get(col)!, i = seen.get(col) ?? 0;
              seen.set(col, i + 1);
              const h = (tall - 2) / n, cx = edge + name + col * wide + 1, cy = y + 1 + i * h, w = wide * span - 2;
              const color = colorOf(s, part);
              if (color) pen.shape(round(cx, cy, w, h - (n > 1 ? 1 : 0), Math.min(4 * k, h / 4)), { fill: color });
              const words = color ? [part.name, time || (by === "class" ? part.who : "")].filter(Boolean) : [part.name];
              const each = Math.min(color ? 11 * k : 8.5 * k, (h / words.length) * 0.78);
              words.forEach((t, j) => line(pen, cx + 2, cy + h / 2 + (j - (words.length - 1) / 2) * each * 1.12, w - 4, j ? each * 0.82 : each, 5 * k, t, color !== "" && !j, color ? INK : DIM));
            }
            y += tall;
          }
          pen.shape(`M${edge} ${y}L${size.w - edge} ${y}`, { stroke: LINE, width: 0.6 });
          y += gap;
        }
        pen.shape(box(0, size.h - 20 * k, size.w, 20 * k), { fill: BUS });
        pen.text(edge, size.h - 6.5 * k, 9.5 * k, "Made with the iSchedulEDU school schedule maker at ischeduledu.app/school", false, INK);
        pen.link(0, size.h - 20 * k, size.w, 20 * k, "https://ischeduledu.app/school/");
      });
    }
  };
}

/** Whether every letter on the page is one the PDF's own fonts have. */
export const plainWords = (s: School) => inFont([s.name, ...s.teachers.map((t) => t.name + t.room), ...s.groups.map((g) => g.name), ...s.subjects.map((x) => x.name), ...s.grades.map((g) => g.name), ...s.bells.flatMap((b) => [b.name, ...b.slots.map((x) => x.name)]), ...s.duties.map((d) => d.name), ...s.lessons.map((l) => l.label ?? ""), ...s.specialDays.map((d) => d.name)].join("").replace(/\n/g, " "));
