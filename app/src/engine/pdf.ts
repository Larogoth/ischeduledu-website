import * as pako from "pako";
import { BODY, BOLD } from "../fonts/widths";
import { PAGE, drawSheet, inFont, winCode, type Look, type Pen } from "./sheet";
import type { Schedule } from "./types";

// A small PDF writer, so sharing works offline. It builds the file as text with one character per byte.

export interface Fonts { body: Uint8Array; bold: Uint8Array }
export interface Link { x: number; y: number; w: number; h: number; url: string }
export interface Size { w: number; h: number }
/** Draws a whole document, asking for a new pen at the start of every page. */
export type Drawing = (newPage: () => Pen) => void;

const bytes = (a: Uint8Array) => { let s = ""; for (let i = 0; i < a.length; i += 4096) s += String.fromCharCode(...a.subarray(i, i + 4096)); return s; };
const binary = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const packed = (dict: string, raw: Uint8Array) => { const z = bytes(pako.deflate(raw)); return `<< ${dict} /Filter /FlateDecode /Length ${z.length} >>\nstream\n${z}\nendstream`; };
const quote = (s: string) => `(${[...s].map((c) => { const n = winCode(c) || 63; return n < 32 || n > 126 || "()\\".includes(c) ? "\\" + n.toString(8).padStart(3, "0") : c; }).join("")})`;
const unicode = (s: string) => `<FEFF${Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, "0")).join("")}>`;

/** The fonts inside the PDF cover Western European letters. */
export const pdfCanWrite = (s: Schedule) => inFont(s.name + s.blocks.map((b) => b.name).join(""));

export const toPdf = (s: Schedule, h24: boolean, link: string, fonts: Fonts) => writePdf(s.name, PAGE, (newPage) => drawSheet(s, h24, link, newPage), fonts);

export function writePdf(title: string, size: Size, draw: Drawing, fonts: Fonts): Uint8Array {
  const pages: { ops: string[]; links: Link[] }[] = [];
  draw(() => {
    // Turned over, so that down the page is positive. Letters are turned back one by one.
    const ops = [`1 0 0 -1 0 ${size.h} cm 1 J 1 j`];
    const links: Link[] = [];
    pages.push({ ops, links });
    const rgb = (hex: string) => [1, 3, 5].map((i) => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
    const path = (d: string) => d.replace(/([MLCZ])([^MLCZ]*)/g, (_, c: string, v: string) => (c === "Z" ? "h " : `${v.trim()} ${c.toLowerCase()} `));
    return {
      shape: (d, { fill, stroke, width = 1 }: Look) => ops.push(`${fill ? `${rgb(fill)} rg ` : ""}${stroke ? `${rgb(stroke)} RG ${+width.toFixed(2)} w ` : ""}${path(d)}${fill && stroke ? "B" : fill ? "f" : "S"}`),
      inside: (d, draw) => { ops.push(`q ${path(d)}W n`); draw(); ops.push("Q"); },
      text: (x, y, size, str, bold, color = "#000000") => ops.push(`BT ${rgb(color)} rg /${bold ? "B" : "R"} ${+size.toFixed(2)} Tf 1 0 0 -1 ${+x.toFixed(2)} ${+y.toFixed(2)} Tm ${quote(str)} Tj ET`),
      link: (x, y, w, h, url) => links.push({ x, y, w, h, url }),
    };
  });
  const font = (name: string, widths: number[], file: number, heavy: boolean) => [
    `<< /Type /Font /Subtype /TrueType /BaseFont /${name} /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${widths.join(" ")}] /FontDescriptor ${file} 0 R >>`,
    `<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [-120 -378 1023 1062] /ItalicAngle 0 /Ascent 883 /Descent -383 /CapHeight 700 /StemV ${heavy ? 160 : 90} /FontFile2 ${file + 1} 0 R >>`,
  ];
  return assemble(title, size, pages.map((p) => ({ content: p.ops.join("\n"), links: p.links })), "/Font << /R 4 0 R /B 7 0 R >>", [
    ...font("ISCHED+Overpass-Medium", BODY, 5, false), packed(`/Length1 ${fonts.body.length}`, fonts.body),
    ...font("ISCHEE+Overpass-Black", BOLD, 8, true), packed(`/Length1 ${fonts.bold.length}`, fonts.bold),
  ]);
}

/** A PDF of ready-drawn pages: JPEG files, one character per byte. */
export function picturesToPdf(name: string, pages: { jpeg: string; links: Link[] }[], width: number, height: number, size: Size = PAGE): Uint8Array {
  return assemble(
    name,
    size,
    pages.map(({ links }, i) => ({ content: `q ${size.w} 0 0 ${size.h} 0 0 cm /P${i} Do Q`, links })),
    `/XObject << ${pages.map((_, i) => `/P${i} ${4 + i} 0 R`).join(" ")} >>`,
    pages.map(({ jpeg }) => `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n${jpeg}\nendstream`),
  );
}

/** Numbers the parts of the file: the catalog, the page list, the title, whatever the pages share, then the pages. */
function assemble(title: string, size: Size, pages: { content: string; links: Link[] }[], resources: string, shared: string[]): Uint8Array {
  const first = 4 + shared.length;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${first + i * 2} 0 R`).join(" ")}] >>`,
    `<< /Title ${unicode(title)} /Creator (iSchedulEDU) >>`,
    ...shared,
  ];
  pages.forEach(({ content, links }, i) => objs.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size.w} ${size.h}] /Resources << ${resources} >> /Contents ${first + 1 + i * 2} 0 R /Annots [${links.map((l) =>
      `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${l.x} ${size.h - l.y - l.h} ${l.x + l.w} ${size.h - l.y}] /A << /S /URI /URI ${quote(l.url)} >> >>`).join(" ")}] >>`,
    packed("", binary(content)),
  ));
  let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const starts = objs.map((o, i) => {
    const pos = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + starts.map((v) => `${String(v).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return binary(out);
}
