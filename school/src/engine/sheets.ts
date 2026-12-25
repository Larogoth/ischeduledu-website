import * as pako from "pako";

// Getting a grid of words out of whatever a school has: cells copied from Excel or Google Sheets, a CSV, or an Excel file.

export type Grid = string[][];
export interface Page { name: string; grid: Grid }

/** Copied cells come with tabs between them. Cells with line breaks inside are in quotes. */
export function fromText(text: string): Grid {
  const src = text.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
  const first = src.split("\n").slice(0, 12).join("\n");
  const sep = first.includes("\t") ? "\t" : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: Grid = [[""]];
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i], row = rows[rows.length - 1], at = row.length - 1;
    if (quoted) {
      if (c !== '"') row[at] += c;
      else if (src[i + 1] === '"') { row[at] += '"'; i++; } else quoted = false;
    } else if (c === '"' && row[at] === "") quoted = true;
    else if (c === sep) row.push("");
    else if (c === "\n") rows.push([""]);
    else row[at] += c;
  }
  return tidy(rows);
}

/** Copied cells as a web page. Merged cells are filled in, which plain text can't do. */
export function fromHtml(html: string): Grid | null {
  const table = new DOMParser().parseFromString(html, "text/html").querySelector("table");
  if (!table) return null;
  const grid: Grid = [];
  [...table.rows].forEach((tr, y) => {
    grid[y] ??= [];
    let x = 0;
    for (const cell of tr.cells) {
      while (grid[y][x] !== undefined) x++;
      for (const br of cell.querySelectorAll("br")) br.replaceWith("\n");
      const text = (cell.textContent ?? "").replace(/\u00a0/g, " ");
      for (let dy = 0; dy < Math.min(cell.rowSpan || 1, 200); dy++) for (let dx = 0; dx < Math.min(cell.colSpan || 1, 60); dx++) (grid[y + dy] ??= [])[x + dx] = text;
    }
  });
  return tidy(grid.map((r) => Array.from(r, (c) => c ?? "")));
}

/** Trims cells and drops empty rows and columns. One empty column stays between others, since it may keep two tables apart. */
export function tidy(g: Grid): Grid {
  const wide = Math.max(0, ...g.map((r) => r.length));
  const rows = g.map((r) => Array.from({ length: wide }, (_, i) => (r[i] ?? "").replace(/[ \t]+/g, " ").split("\n").map((x) => x.trim()).filter(Boolean).join("\n"))).filter((r) => r.some(Boolean));
  const full = Array.from({ length: wide }, (_, i) => rows.some((r) => r[i])), keep = full.map((x, i) => x || (full[i - 1] && full.indexOf(true, i) > 0));
  return rows.map((r) => r.filter((_, i) => keep[i]));
}

// ---- Excel files ----

function unzip(file: Uint8Array): Map<string, () => string> {
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let end = file.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  const out = new Map<string, () => string>();
  let at = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    if (v.getUint32(at, true) !== 0x02014b50) break;
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true);
    const nameLen = v.getUint16(at + 28, true), extra = v.getUint16(at + 30, true), note = v.getUint16(at + 32, true), head = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(file.subarray(at + 46, at + 46 + nameLen));
    out.set(name, () => {
      const from = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true);
      const raw = file.subarray(from, from + size);
      return new TextDecoder().decode(how === 8 ? pako.inflateRaw(raw) : raw);
    });
    at += 46 + nameLen + extra + note;
  }
  return out;
}

const plain = (s: string) => s.replace(/&(#x?[0-9a-f]+|lt|gt|amp|quot|apos);/gi, (_, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ({ lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()]);
const attr = (tag: string, name: string) => { const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag); return m ? plain(m[1]) : ""; };
/** All the text inside, without the reading aids some languages add. */
const words = (xml: string) => [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1])).join("");
const colOf = (ref: string) => [.../^[A-Z]+/.exec(ref)?.[0] ?? "A"].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const rowOf = (ref: string) => +(/\d+/.exec(ref)?.[0] ?? 1) - 1;

function clockText(value: number): string {
  const m = Math.round((value % 1) * 1440);
  return `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
}

/** Every visible sheet of an .xlsx file. */
export function fromExcel(file: Uint8Array): Page[] {
  if (file[0] === 0xd0 && file[1] === 0xcf) throw new Error("That's an older kind of Excel file. In Excel, choose Save As and pick .xlsx, or copy the cells and paste them here.");
  let zip: Map<string, () => string>;
  try { zip = unzip(file); } catch { throw new Error("That doesn't look like an Excel file. Copy the cells and paste them here instead."); }
  const get = (name: string) => zip.get(name)?.() ?? "";
  const book = get("xl/workbook.xml");
  if (!book) throw new Error("There's no spreadsheet in that file. Copy the cells and paste them here instead.");
  const shared = [...get("xl/sharedStrings.xml").matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => words(m[1] ?? ""));
  const styles = get("xl/styles.xml");
  const formats = new Map([...styles.matchAll(/<numFmt\s([^>]*)\/?>/g)].map((m) => [attr(m[1], "numFmtId"), attr(m[1], "formatCode")]));
  const isTime = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] ?? "").matchAll(/<xf\s([^>]*)\/?>/g)].map((m) => {
    const id = attr(m[1], "numFmtId");
    return (+id >= 18 && +id <= 22) || (+id >= 45 && +id <= 47) || /h/i.test((formats.get(id) ?? "").replace(/"[^"]*"|\[[^\]]*\]/g, ""));
  });
  const links = new Map([...get("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s([^>]*)\/?>/g)].map((m) => [attr(m[1], "Id"), attr(m[1], "Target")]));
  const pages: Page[] = [];
  for (const m of book.matchAll(/<sheet\s([^>]*)\/?>/g)) {
    if (/hidden/i.test(attr(m[1], "state"))) continue;
    const target = links.get(attr(m[1], "r:id")) ?? "";
    const xml = get(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    const grid: Grid = [];
    let y = -1;
    for (const r of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      y = attr(r[1], "r") ? +attr(r[1], "r") - 1 : y + 1;
      if (y > 2000) break;
      const row = (grid[y] = [] as string[]);
      let x = -1;
      for (const c of (r[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1], "r"), type = attr(c[1], "t"), inside = c[2] ?? "";
        x = ref ? colOf(ref) : x + 1;
        if (x > 200) continue;
        const value = plain(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(inside)?.[1] ?? "");
        row[x] = type === "s" ? shared[+value] ?? "" : type === "inlineStr" ? words(inside) : type === "e" ? "" : type === "b" ? "" : value && (!type || type === "n") && isTime[+attr(c[1], "s")] && !isNaN(+value) ? clockText(+value) : value;
      }
    }
    const full = Array.from(grid, (r) => Array.from(r ?? [], (c) => c ?? ""));
    for (const x of xml.matchAll(/<mergeCell\s([^>]*)\/?>/g)) {
      const [a, b = a] = attr(x[1], "ref").split(":");
      const text = full[rowOf(a)]?.[colOf(a)] ?? "";
      if (text) for (let r = rowOf(a); r <= Math.min(rowOf(b), full.length - 1, rowOf(a) + 200); r++) for (let c = colOf(a); c <= Math.min(colOf(b), colOf(a) + 60); c++) full[r][c] = text;
    }
    const done = tidy(full.map((r) => Array.from(r, (c) => c ?? "")));
    if (done.length) pages.push({ name: attr(m[1], "name"), grid: done });
  }
  if (!pages.length) throw new Error("That spreadsheet is empty.");
  return pages;
}

/** Back to tabs, the way a copied sheet looks, so it can be corrected by hand. */
export const toText = (g: Grid) => g.map((r) => r.map((c) => (/["\n\t]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join("\t")).join("\n");
