/* eslint-disable @typescript-eslint/no-explicit-any -- reads files and links of unknown shape */
import * as pako from "pako";
import { inOrder } from "./duty";
import { parseTime } from "./time";
import { PALETTE, uid, type Block, type Schedule } from "./types";

/** Swift writes dates as seconds since 1 Jan 2001 UTC. */
const SWIFT_EPOCH = Date.UTC(2001, 0, 1);

const hex2 = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 255).toString(16).padStart(2, "0");
const toBase64Url = (b: Uint8Array) =>
  btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64 = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "")), (c) => c.charCodeAt(0));

/**
 * The iPhone app's v3 format ({n, e:[{n,s,e}], t}) plus fields it ignores: b/f are wall-clock
 * minutes (so a share across time zones keeps its times), c is the colour and a the alert.
 * d says what the teacher chose for a duty.
 */
export function encodeShare(s: Schedule): string {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const secs = (m: number) =>
    (new Date(midnight.getFullYear(), midnight.getMonth(), midnight.getDate(), Math.floor(m / 60), m % 60).getTime() -
      SWIFT_EPOCH) / 1000;
  const json = JSON.stringify({
    n: s.name,
    t: 0,
    e: s.blocks.map((b) => ({
      n: b.name, s: secs(b.start), e: secs(b.end), b: b.start, f: b.end, c: b.color.slice(1), a: b.alert ? 1 : 0, ...(b.duty ? { d: b.duty } : {}),
    })),
  });
  const raw = new TextEncoder().encode(json);
  // The iPhone app only makes room for 4x the zipped size, so never zip tighter than that.
  for (const opt of [{ level: 9 }, { level: 1 }, { level: 9, strategy: 2 }] as pako.DeflateFunctionOptions[]) {
    const zip = pako.deflateRaw(raw, opt);
    if (zip.length * 4 > raw.length) return `data=${toBase64Url(zip)}&v=3&c=1`;
  }
  return `data=${toBase64Url(raw)}&v=3&c=0`;
}

const wall = (v: unknown): number | null => {
  let d: Date | null = null;
  if (typeof v === "number") d = new Date(SWIFT_EPOCH + v * 1000);
  else if (typeof v === "string") {
    const t = parseTime(v);
    if (t !== null) return t;
    d = new Date(v);
  }
  return d && !isNaN(d.getTime()) ? d.getHours() * 60 + d.getMinutes() : null;
};
const minute = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1440 ? (v as number) : null);

/** Reads every format the iPhone app has ever shared, and validates it. */
export function readSchedule(raw: unknown): Schedule {
  const o = raw as Record<string, any>;
  if (!o || typeof o !== "object") throw new Error("That isn't a schedule.");
  const list = Array.isArray(o.e) ? o.e : Array.isArray(o.events) ? o.events : Array.isArray(o.setEvents) ? o.setEvents
    : Array.isArray(o.blocks) ? o.blocks : null;
  if (!list) throw new Error("That isn't a schedule.");
  const blocks: Block[] = [];
  for (const [i, e] of list.slice(0, 200).entries()) {
    if (!e || typeof e !== "object") continue;
    const start = minute(e.b) ?? (o.blocks ? minute(e.start) : wall(e.s ?? e.startTime ?? e.start));
    const end = minute(e.f) ?? (o.blocks ? minute(e.end) : wall(typeof e.e === "number" ? e.e : e.endTime ?? e.end));
    if (start === null || end === null || end <= start) continue;
    const cd = e.colorData;
    const color = /^#?[0-9a-f]{6}$/i.test(e.c ?? e.color ?? "") ? "#" + String(e.c ?? e.color).replace("#", "").toUpperCase()
      : cd && [cd.red, cd.green, cd.blue].every((n) => typeof n === "number")
        ? ("#" + hex2(cd.red) + hex2(cd.green) + hex2(cd.blue)).toUpperCase() : null;
    blocks.push({
      id: uid(),
      name: String(e.n ?? e.name ?? "").slice(0, 80) || `Period ${i + 1}`,
      start,
      end,
      // Shares from the iPhone app arrive all blue or without a colour: give them distinct ones.
      color: color && color !== "#0000FF" ? color : PALETTE[blocks.length % (PALETTE.length - 1)].hex,
      alert: typeof e.a === "number" ? e.a === 1 : e.alert !== false && e.enableAlert !== false,
      ...(e.pinned === true ? { pinned: true } : {}),
      ...(["me", "all", "no"].includes(e.d ?? e.duty) ? { duty: e.d ?? e.duty } : {}),
    });
  }
  if (!blocks.length) throw new Error("That schedule has no classes in it.");
  return { id: uid(), name: String(o.n ?? o.name ?? "").trim().slice(0, 80) || "Imported schedule", blocks: inOrder(blocks) };
}

/** A link, a scanned code or a file's text. */
export function decodeShare(text: string): Schedule {
  const s = text.trim();
  if (s.startsWith("{")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(s);
    } catch {
      throw new Error("That file is damaged and can't be read.");
    }
    return readSchedule((parsed as any)?.schedule ?? parsed);
  }
  // Old links joined their parts with "?" instead of "&".
  const at = s.indexOf("data=");
  if (at < 0) throw new Error("That link or code isn't an iSchedulEDU schedule.");
  const q = new URLSearchParams(s.slice(at).replace(/\?([vc])=/g, "&$1=").replace(/\+/g, "%2B"));
  let parsed: unknown;
  try {
    let bytes = fromBase64(q.get("data") ?? "");
    if (q.get("c")?.startsWith("1")) {
      if (bytes.length > 100_000) throw new Error();
      bytes = pako.inflateRaw(bytes);
    }
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("The link is cut off or damaged. Ask for it to be sent again.");
  }
  return readSchedule(parsed);
}

/** The iPhone app's .ischedule file. */
export function toIscheduleFile(s: Schedule): string {
  const secs = (m: number) => {
    const n = new Date();
    return (new Date(n.getFullYear(), n.getMonth(), n.getDate(), Math.floor(m / 60), m % 60).getTime() - SWIFT_EPOCH) / 1000;
  };
  const uuid = () => (globalThis.crypto?.randomUUID?.() ?? "00000000-0000-4000-8000-000000000000").toUpperCase();
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return JSON.stringify({
    id: uuid(), name: s.name, scheduleType: "custom",
    events: s.blocks.map((b) => ({
      id: uuid(), name: b.name, startTime: secs(b.start), endTime: secs(b.end), enableAlert: b.alert,
      colorData: { red: ch(b.color, 0), green: ch(b.color, 1), blue: ch(b.color, 2) }, ...(b.duty ? { duty: b.duty } : {}),
    })),
  });
}
