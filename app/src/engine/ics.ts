import { bellsFor } from "./bells";
import { planFor, rotationLetters } from "./resolve";
import { addDays } from "./time";
import type { Data, ISODate, Minutes } from "./types";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** RFC 5545: lines are at most 75 bytes. */
function fold(line: string): string {
  const enc = new TextEncoder();
  let out = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) {
      out += "\r\n ";
      size = 1;
    }
    out += ch;
    size += n;
  }
  return out;
}

export interface IcsOptions {
  from: ISODate;
  to: ISODate;
  classes: boolean;
  /** Short entries with an alarm at every bell. */
  bells: boolean;
}

/** Times are "floating" (no zone): 8:05 is 8:05 wherever the phone is, like a bell on the wall. */
export function toCalendar(data: Data, o: IcsOptions): { text: string; count: number } {
  const letters = rotationLetters(data.rotation, data.daysOff);
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//iSchedulEDU//Web//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:iSchedulEDU"];
  let count = 0;
  const event = (iso: ISODate, a: Minutes, b: Minutes, title: string, note: string, alarm: boolean, key: string) => {
    const t = (m: number) => {
      const day = m >= 1440 ? addDays(iso, 1) : iso;
      return `${day.replace(/-/g, "")}T${String(Math.floor(m / 60) % 24).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
    };
    lines.push("BEGIN:VEVENT", `UID:${iso}-${key}@ischeduledu.app`, `DTSTAMP:${stamp}`, `DTSTART:${t(a)}`, `DTEND:${t(b)}`,
      fold(`SUMMARY:${esc(title)}`), fold(`DESCRIPTION:${esc(note)}`), "TRANSP:TRANSPARENT");
    if (alarm) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", fold(`DESCRIPTION:${esc(title)}`), "END:VALARM");
    lines.push("END:VEVENT");
    count++;
  };
  for (let d = o.from, n = 0; d <= o.to && n < 400; d = addDays(d, 1), n++) {
    const plan = planFor(data, d, letters);
    const note = plan.letter ? `${plan.title} (${plan.letter} day)` : plan.title;
    if (o.classes) plan.blocks.forEach((b, i) => event(d, b.start, b.end, b.name, note, false, `c${i}`));
    if (o.bells) bellsFor(plan, data.settings).forEach((b) => event(d, b.at, b.at + 1, b.title, b.body, true, `b${b.at}${b.kind}`));
  }
  lines.push("END:VCALENDAR");
  return { text: lines.join("\r\n") + "\r\n", count };
}
