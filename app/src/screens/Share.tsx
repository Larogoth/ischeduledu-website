import { useMemo, useState } from "react";
import { encodeShare, toIscheduleFile } from "../engine/share";
import { pdfCanWrite } from "../engine/pdf";
import { hasMine, inOrder, studentCopy } from "../engine/duty";
import { PAGE, drawSheet } from "../engine/sheet";
import { formatDuration, formatRange } from "../engine/time";
import type { Schedule } from "../engine/types";
import { useData } from "../store";
import { Icon, Switch, hoursOf } from "../ui/bits";
import { Sheet } from "../ui/dialogs";
import { Qr, copyText, fileName, shareFile, sharePages } from "../ui/files";

/** One link for everyone: phones that still have the iPhone app open it there, any other device gets a page that hands it to the web app. */
export const shareLink = (s: Schedule) => `${location.origin}/import?${encodeShare(s)}`;

export const asText = (s: Schedule, h24: boolean) =>
  [s.name, hoursOf(s, h24), "", ...inOrder(s.blocks).map((b) => `${formatRange(b.start, b.end, h24)}  ${b.name} (${formatDuration(b.end - b.start)})`)].join("\n");

export const sharePdf = (s: Schedule, h24: boolean) =>
  sharePages(s.name, PAGE, (newPage) => drawSheet(s, h24, shareLink(studentCopy(s)), newPage), pdfCanWrite(s));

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
