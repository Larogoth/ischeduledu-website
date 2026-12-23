import { useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { encodeShare, toIscheduleFile } from "../engine/share";
import { PAGE, drawPages, pdfCanWrite, picturesToPdf, toPdf } from "../engine/pdf";
import { byStart } from "../engine/resolve";
import { formatDuration, formatRange } from "../engine/time";
import type { Schedule } from "../engine/types";
import { toast, useData } from "../store";
import { Icon, hoursOf } from "../ui/bits";
import { Sheet } from "../ui/dialogs";

/** One link for everyone: phones that still have the iPhone app open it there, any other device gets a page that hands it to the web app. */
export const shareLink = (s: Schedule) => `${location.origin}/import?${encodeShare(s)}`;

export const asText = (s: Schedule, h24: boolean) =>
  [s.name, hoursOf(s, h24), "", ...[...s.blocks].sort(byStart).map((b) => `${formatRange(b.start, b.end, h24)}  ${b.name} (${formatDuration(b.end - b.start)})`)].join("\n");

export function save(name: string, type: string, content: BlobPart) {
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

/** The same page drawn by the browser, which has a font for every language and emoji. */
function drawnPdf(s: Schedule, h24: boolean): Uint8Array {
  const scale = 3;
  const pages: HTMLCanvasElement[] = [];
  drawPages(s, h24, () => {
    const canvas = document.createElement("canvas");
    pages.push(canvas);
    canvas.width = PAGE.w * scale;
    canvas.height = PAGE.h * scale;
    const c = canvas.getContext("2d")!;
    c.scale(scale, scale);
    c.fillStyle = "#fff";
    c.fillRect(0, 0, PAGE.w, PAGE.h);
    return {
      color: (hex) => { c.fillStyle = hex; },
      rect: (x, y, w, h) => c.fillRect(x, y, w, h),
      text: (x, y, size, str, bold, max) => { c.font = `${bold ? "bold " : ""}${size}px Helvetica, Arial, sans-serif`; c.fillText(str, x, y, max); },
    };
  });
  return picturesToPdf(pages.map((c) => atob(c.toDataURL("image/jpeg", 0.92).split(",")[1])), PAGE.w * scale, PAGE.h * scale);
}

export const sharePdf = (s: Schedule, h24: boolean) =>
  shareFile(`${fileName(s.name)}.pdf`, "application/pdf", pdfCanWrite(s) ? toPdf(s, h24) : drawnPdf(s, h24));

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
    try {
      const q = qrcode(0, "L");
      q.addData(text);
      q.make();
      const n = q.getModuleCount();
      let d = "";
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
      return { d, size: n + 8 };
    } catch {
      return null;
    }
  }, [text]);
  if (!made) return <p className="note"><Icon name="warn" size={18} />This schedule is too long for a code. Send the link instead.</p>;
  return <svg className="qr" viewBox={`0 0 ${made.size} ${made.size}`} shapeRendering="crispEdges" role="img" aria-label="Code to scan"><rect width="100%" height="100%" fill="#fff" /><path d={made.d} fill="#16182B" /></svg>;
}

export function ShareSheet({ s, onClose }: { s: Schedule; onClose: () => void }) {
  const h24 = useData().settings.clock24;
  const [link] = useState(() => shareLink(s));
  const text = asText(s, h24);
  return (
    <Sheet title={`Share ${s.name}`} onClose={onClose}>
      <div className="share">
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
