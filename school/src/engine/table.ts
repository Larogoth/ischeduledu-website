import { sameDays, toTable } from "./days";
import type { School } from "./types";

// The board as a spreadsheet, colors and all.

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\n/g, "<br>");
/** A cell that starts like a formula is kept as words. */
const cell = (s: string, by: string) => { const x = /^[=+\-@\t]/.test(s) ? `'${s}` : s; return new RegExp(`["\n${by}]`).test(x) ? `"${x.replace(/"/g, '""')}"` : x; };

function tables(s: School, by: "teacher" | "class") {
  return sameDays(s, (d) => JSON.stringify(toTable(s, by, d))).flatMap(({ days, label }) => toTable(s, by, days[0]).map((t) => ({ ...t, title: [label, t.title].filter(Boolean).join(", ") })));
}
export function toSpreadsheet(s: School, by: "teacher" | "class"): { html: string; tabs: string; csv: string } {
  const all = tables(s, by);
  const text = (sep: string) => all.map((t) => [...(t.title ? [cell(t.title, sep)] : []), t.head.map((x) => cell(x, sep)).join(sep), ...t.rows.map((r) => r.cells.map((x) => cell(x, sep)).join(sep))].join("\r\n")).join("\r\n\r\n");
  const td = (x: string, i: number, color: string) => `<td style="border:1px solid #D3DEE9;padding:4px 6px;${color ? `background-color:${color};color:#16182B;` : ""}${i ? "text-align:center;" : "font-weight:bold;"}">${esc(x)}</td>`;
  const html = `<meta charset="utf-8"><table style="border-collapse:collapse;font-family:Arial">${all.map((t) => `${t.title ? `<tr><td style="font-weight:bold;font-size:14pt">${esc(t.title)}</td></tr>` : ""}<tr>${t.head.map((x) => `<td style="border:1px solid #D3DEE9;padding:4px 6px;font-weight:bold;background-color:#FFD02E;text-align:center">${esc(x)}</td>`).join("")}</tr>${t.rows.map((r) => `<tr>${r.cells.map((x, i) => td(x, i, r.colors[i])).join("")}</tr>`).join("")}<tr><td></td></tr>`).join("")}</table>`;
  return { html, tabs: text("\t"), csv: `\uFEFF${text(",")}` };
}
