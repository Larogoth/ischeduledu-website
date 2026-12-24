import { useEffect, useMemo, useState } from "react";
import { encodeShare, toIscheduleFile } from "../engine/share";
import { pdfCanWrite, picturesToPdf, toPdf, type Fonts, type Link } from "../engine/pdf";
import { qrRuns } from "../engine/qr";
import { hasMine, inOrder, studentCopy } from "../engine/duty";
import { PAGE, drawSheet } from "../engine/sheet";
import { formatDuration, formatRange } from "../engine/time";
import type { Schedule } from "../engine/types";
import bodyFont from "../fonts/overpass-body.ttf?url";
import boldFont from "../fonts/overpass-bold.ttf?url";
import { toast, useData } from "../store";
import { Icon, Switch, hoursOf } from "../ui/bits";
import { Sheet } from "../ui/dialogs";

/** One link for everyone: phones that still have the iPhone app open it there, any other device gets a page that hands it to the web app. */
export const shareLink = (s: Schedule) => `${location.origin}/import?${encodeShare(s)}`;

export const asText = (s: Schedule, h24: boolean) =>
  [s.name, hoursOf(s, h24), "", ...inOrder(s.blocks).map((b) => `${formatRange(b.start, b.end, h24)}  ${b.name} (${formatDuration(b.end - b.start)})`)].join("\n");

function save(name: string, type: string, content: BlobPart) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
const fileName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, "-").trim() || "Schedule";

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

/** The same page as a picture. The browser has letters for every language, and emoji. */
function drawnPdf(s: Schedule, h24: boolean): Uint8Array {
  const scale = 3;
  const pages: { canvas: HTMLCanvasElement; links: Link[] }[] = [];
  drawSheet(s, h24, shareLink(studentCopy(s)), () => {
    const canvas = document.createElement("canvas");
    const links: Link[] = [];
    pages.push({ canvas, links });
    canvas.width = PAGE.w * scale;
    canvas.height = PAGE.h * scale;
    const c = canvas.getContext("2d")!;
    c.scale(scale, scale);
    c.lineCap = c.lineJoin = "round";
    c.fillStyle = "#fff";
    c.fillRect(0, 0, PAGE.w, PAGE.h);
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
  return picturesToPdf(s.name, pages.map(({ canvas, links }) => ({ jpeg: atob(canvas.toDataURL("image/jpeg", 0.92).split(",")[1]), links })), PAGE.w * scale, PAGE.h * scale);
}

export const sharePdf = (s: Schedule, h24: boolean) =>
  shareFile(`${fileName(s.name)}.pdf`, "application/pdf", fonts && pdfCanWrite(s) ? toPdf(s, h24, shareLink(studentCopy(s)), fonts) : drawnPdf(s, h24));

export async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast("Couldn't copy. Select the text and copy it yourself.");
  }
}

function Qr({ text }: { text: string }) {
  const made = useMemo(() => {
    const code = qrRuns(text);
    return code && { d: code.runs.map(([x, y, w]) => `M${x + 4} ${y + 4}h${w}v1h-${w}z`).join(""), size: code.size + 8 };
  }, [text]);
  if (!made) return <p className="note"><Icon name="warn" size={18} />This schedule is too long for a code. Send the link instead.</p>;
  return <svg className="qr" viewBox={`0 0 ${made.size} ${made.size}`} shapeRendering="crispEdges" role="img" aria-label="Code to scan"><rect width="100%" height="100%" fill="#fff" /><path d={made.d} fill="#16182B" /></svg>;
}

export function ShareSheet({ s: whole, onClose }: { s: Schedule; onClose: () => void }) {
  const h24 = useData().settings.clock24;
  const [mine, setMine] = useState(() => !studentCopy(whole).blocks.length);
  const s = useMemo(() => (mine ? whole : studentCopy(whole)), [mine, whole]);
  const link = useMemo(() => shareLink(s), [s]);
  const text = asText(s, h24);
  return (
    <Sheet title={`Share ${s.name}`} onClose={onClose}>
      <div className="share">
        {hasMine(whole.blocks) && <Switch label="Include my duties" note={mine ? "Anyone you send this to can see them." : "They're just for you, so they're left out."} on={mine} onChange={setMine} />}
        <Qr text={link} />
        <p>Scan with a phone or tablet camera. It opens in any browser.</p>
        <div className="share-list">
          {"share" in navigator && <button className="btn primary" onClick={() => navigator.share({ title: s.name, text: `${s.name} on iSchedulEDU`, url: link }).catch(() => {})}><Icon name="share" />Send</button>}
          <button className="btn" onClick={() => copyText(link, "Link")}><Icon name="link" />Copy link</button>
          <button className="btn" onClick={() => copyText(text, "Schedule")}><Icon name="copy" />Copy as text</button>
          <button className="btn" onClick={() => sharePdf(s, h24)}><Icon name="down2" />PDF</button>
          <button className="btn" onClick={() => shareFile(`${fileName(s.name)}.ischedule`, "application/json", toIscheduleFile(s))}><Icon name="down2" />Schedule file</button>
        </div>
      </div>
    </Sheet>
  );
}
