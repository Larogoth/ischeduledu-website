import { formatDuration, formatTime } from "./time";
import type { Schedule } from "./types";

// A one-page-at-a-time PDF writer using the fonts every PDF reader has, so sharing works offline.

const W = 612;
const H = 792;
/** Unicode punctuation that WinAnsi has at other positions. */
const WIN: Record<string, number> = { "–": 150, "—": 151, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "…": 133, "€": 128 };

/** The built-in PDF fonts only cover Western European letters. */
export const pdfCanWrite = (s: Schedule) =>
  [...(s.name + s.blocks.map((b) => b.name).join(""))].every((c) => c.charCodeAt(0) < 256 || c in WIN);

const encode = (s: string) =>
  [...s].map((c) => {
    const n = WIN[c] ?? (c.codePointAt(0)! < 256 ? c.charCodeAt(0) : 63);
    return n < 32 || n > 126 || c === "(" || c === ")" || c === "\\" ? "\\" + n.toString(8).padStart(3, "0") : c;
  }).join("");

export function toPdf(s: Schedule, h24: boolean): Uint8Array {
  const pages: string[] = [];
  let ops: string[] = [];
  const text = (x: number, y: number, size: number, str: string, bold = false) =>
    ops.push(`BT /${bold ? "B" : "R"} ${size} Tf ${x} ${(H - y).toFixed(1)} Td (${encode(str)}) Tj ET`);
  const color = (hex: string) =>
    ops.push([0, 1, 2].map((i) => (parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255).toFixed(3)).join(" ") + " rg");
  const rect = (x: number, y: number, w: number, h: number) => ops.push(`${x} ${(H - y - h).toFixed(1)} ${w} ${h} re f`);
  const clip = (str: string, max: number) => (str.length > max ? str.slice(0, max - 1) + "…" : str);

  const blocks = [...s.blocks].sort((a, b) => a.start - b.start);
  const perPage = 18;
  const count = Math.max(1, Math.ceil(blocks.length / perPage));
  const row = Math.min(46, 610 / Math.max(1, Math.min(blocks.length, perPage)));
  for (let p = 0; p < count; p++) {
    ops = [];
    color("#16182B");
    text(48, 78, 28, clip(s.name, 34), true);
    if (blocks.length) {
      text(48, 102, 13, `${formatTime(blocks[0].start, h24)} – ${formatTime(Math.max(...blocks.map((b) => b.end)), h24)}` +
        `   •   ${blocks.length} ${blocks.length === 1 ? "event" : "events"}${count > 1 ? `   •   page ${p + 1} of ${count}` : ""}`);
    }
    blocks.slice(p * perPage, (p + 1) * perPage).forEach((b, i) => {
      const y = 126 + i * row;
      color(b.color);
      rect(48, y, 10, row - 5);
      color("#F2F3F7");
      rect(58, y, W - 106, row - 5);
      color("#16182B");
      const mid = y + (row - 5) / 2 + 5;
      text(72, mid, 14, clip(b.name, 32), true);
      text(330, mid, 13, `${formatTime(b.start, h24)} – ${formatTime(b.end, h24)}`);
      text(490, mid, 13, formatDuration(b.end - b.start));
    });
    color("#5A5F73");
    text(48, H - 34, 10, "Made with iSchedulEDU  •  ischeduledu.app");
    pages.push(ops.join("\n"));
  }

  const objs: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  pages.forEach((p, i) => objs.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
    `<< /Length ${p.length} >>\nstream\n${p}\nendstream`,
  ));
  let out = "%PDF-1.4\n";
  const at = objs.map((o, i) => {
    const pos = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0));
}
