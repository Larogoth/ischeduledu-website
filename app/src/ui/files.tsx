import { useEffect, useMemo } from "react";
import { picturesToPdf, writePdf, type Drawing, type Fonts, type Link, type Size } from "../engine/pdf";
import { qrRuns } from "../engine/qr";
import bodyFont from "../fonts/overpass-body.ttf?url";
import boldFont from "../fonts/overpass-bold.ttf?url";
import { toast } from "../store";
import { Icon } from "./bits";

// Handing things over: files, PDFs, codes to scan and copied text.

function save(name: string, type: string, content: BlobPart) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
export const fileName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, "-").trim() || "Schedule";

/** The phone's own share menu when it takes files, a download everywhere else. */
export async function shareFile(name: string, type: string, content: BlobPart) {
  const file = new File([content], name, { type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  save(name, type, content);
}

let fonts: Fonts | null = null;
/** Fetched ahead of time: phones only open the share menu straight from a tap, with no wait in between. */
export function useSheetFonts() {
  useEffect(() => {
    if (fonts) return;
    const get = async (url: string) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      return new Uint8Array(await r.arrayBuffer());
    };
    Promise.all([get(bodyFont), get(boldFont)]).then(([body, bold]) => { fonts = { body, bold }; }).catch(() => {});
  }, []);
}

/** The same pages as pictures. The browser has letters for every language, and emoji. */
function drawnPdf(title: string, size: Size, draw: Drawing): Uint8Array {
  const scale = 3;
  const pages: { canvas: HTMLCanvasElement; links: Link[] }[] = [];
  draw(() => {
    const canvas = document.createElement("canvas");
    const links: Link[] = [];
    pages.push({ canvas, links });
    canvas.width = size.w * scale;
    canvas.height = size.h * scale;
    const c = canvas.getContext("2d")!;
    c.scale(scale, scale);
    c.lineCap = c.lineJoin = "round";
    c.fillStyle = "#fff";
    c.fillRect(0, 0, size.w, size.h);
    return {
      shape: (d, { fill, stroke, width = 1 }) => {
        const path = new Path2D(d);
        if (fill) { c.fillStyle = fill; c.fill(path); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(path); }
      },
      inside: (d, draw) => { c.save(); c.clip(new Path2D(d)); draw(); c.restore(); },
      text: (x, y, size, str, bold, color = "#000") => { c.fillStyle = color; c.font = `${bold ? 850 : 500} ${size}px Overpass, Helvetica, Arial, sans-serif`; c.fillText(str, x, y); },
      link: (x, y, w, h, url) => links.push({ x, y, w, h, url }),
    };
  });
  return picturesToPdf(title, pages.map(({ canvas, links }) => ({ jpeg: atob(canvas.toDataURL("image/jpeg", 0.92).split(",")[1]), links })), size.w * scale, size.h * scale, size);
}

/** Shares a PDF. plain: every letter in it is one the PDF's own fonts have. */
export const sharePages = (title: string, size: Size, draw: Drawing, plain: boolean) =>
  shareFile(`${fileName(title)}.pdf`, "application/pdf", fonts && plain ? writePdf(title, size, draw, fonts) : drawnPdf(title, size, draw));

export async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast("Couldn't copy. Select the text and copy it yourself.");
  }
}

export function Qr({ text, long = "This schedule is too long for a code. Send the link instead." }: { text: string; long?: string }) {
  const made = useMemo(() => {
    const code = qrRuns(text);
    return code && { d: code.runs.map(([x, y, w]) => `M${x + 4} ${y + 4}h${w}v1h-${w}z`).join(""), size: code.size + 8 };
  }, [text]);
  if (!made) return <p className="note"><Icon name="warn" size={18} />{long}</p>;
  return <svg className="qr" viewBox={`0 0 ${made.size} ${made.size}`} shapeRendering="crispEdges" role="img" aria-label="Code to scan"><rect width="100%" height="100%" fill="#fff" /><path d={made.d} fill="#16182B" /></svg>;
}
