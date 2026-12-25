/* eslint-disable @typescript-eslint/no-explicit-any -- reads files and links of unknown shape */
import { addDays, dateOf, isoOf, parseTime } from "./time";
import { momentAt, planFor } from "./resolve";
import { LETTERS, type Data, type Schedule } from "./types";

export function emptyData(today = isoOf(new Date())): Data {
  // A school year: this August (or last, before July) to mid-June.
  const d = dateOf(today);
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return {
    v: 1,
    schedules: [],
    week: Array.from({ length: 7 }, () => ({ plan: null, alerts: true })),
    rotation: { on: false, days: 2, start: `${y}-08-17`, end: `${y + 1}-06-11`, dayOff: "shift", plans: {} },
    daysOff: {},
    changes: {},
    swaps: {},
    settings: { sound: "ding", volume: 0.8, insist: false, warn: 0, startBell: false, clock24: false, theme: "auto", view: "day" },
  };
}

const obj = (x: unknown): Record<string, any> => (x && typeof x === "object" && !Array.isArray(x) ? (x as any) : {});
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Accepts saved or restored data of any quality and returns something every screen can rely on. */
export function cleanData(raw: unknown): Data {
  const r = obj(raw);
  const base = emptyData();
  const block = (b: any, i: number) => {
    const ok = b && Number.isInteger(b.start) && Number.isInteger(b.end) && b.start >= 0 && b.end <= 1440 && b.end > b.start;
    return ok ? [{
      id: String(b.id ?? `b${i}`), name: String(b.name ?? "Class").slice(0, 80), start: b.start as number, end: b.end as number,
      color: /^#[0-9a-f]{6}$/i.test(b.color) ? (b.color as string) : "#5BB8FF", alert: b.alert !== false,
      ...(typeof b.pinned === "boolean" ? { pinned: b.pinned as boolean } : {}),
      ...(["me", "all", "no"].includes(b.duty) ? { duty: b.duty as "me" | "all" | "no" } : {}),
    }] : [];
  };
  const blocks = (list: unknown) => (Array.isArray(list) ? list.flatMap(block) : []);
  const special = (x: any): Pick<Schedule, "special"> =>
    x && typeof x.name === "string" && x.name && ["same", "week", "letters"].includes(x.cycle) && Number.isInteger(x.days) && x.days > 0 && x.days < 256
      ? { special: { name: x.name.slice(0, 40), cycle: x.cycle, days: x.days } } : {};
  const schedules: Schedule[] = (Array.isArray(r.schedules) ? r.schedules : [])
    .filter((s: any) => s && s.id)
    .map((s: any) => ({ id: String(s.id), name: String(s.name || "Schedule").slice(0, 80), blocks: blocks(s.blocks), ...(typeof s.from === "string" && s.from ? { from: s.from.slice(0, 170) } : {}), ...special(s.special) }));
  const known = new Set(schedules.map((s) => s.id));
  const plan = (id: unknown) => (typeof id === "string" && known.has(id) ? id : null);
  const rot = obj(r.rotation);
  const set = obj(r.settings);
  const dates = <T>(x: unknown, f: (v: any) => T | null) =>
    Object.fromEntries(Object.entries(obj(x)).flatMap(([k, v]) => {
      const t = isDate(k) ? f(v) : null;
      return t === null ? [] : [[k, t] as const];
    }));
  const pick = <T>(v: unknown, from: readonly T[], or: T) => (from.includes(v as T) ? (v as T) : or);
  return {
    v: 1,
    schedules,
    week: base.week.map((_, i) => {
      const w = obj(Array.isArray(r.week) ? r.week[i] : null);
      return { plan: plan(w.plan), alerts: w.alerts !== false };
    }),
    rotation: {
      on: rot.on === true,
      days: Number.isInteger(rot.days) && rot.days >= 2 && rot.days <= 8 ? rot.days : 2,
      start: isDate(rot.start) ? rot.start : base.rotation.start,
      end: isDate(rot.end) ? rot.end : base.rotation.end,
      dayOff: pick(rot.dayOff, ["shift", "hold"] as const, "shift"),
      plans: Object.fromEntries(LETTERS.map((l) => [l, plan(obj(rot.plans)[l])])),
    },
    daysOff: dates(r.daysOff, (v) => String(v ?? "").slice(0, 60)),
    changes: dates(r.changes, (v) => {
      const b = blocks(obj(v).blocks);
      return b.length ? { note: String(obj(v).note ?? "").slice(0, 80), from: String(obj(v).from ?? "").slice(0, 80), blocks: b } : null;
    }),
    swaps: dates(r.swaps, plan),
    settings: {
      sound: pick(set.sound, ["ding", "bell", "chime", "none"] as const, "ding"),
      volume: typeof set.volume === "number" ? Math.min(1, Math.max(0, set.volume)) : 0.8,
      insist: set.insist === true,
      warn: pick(set.warn, [0, 1, 2, 3, 5, 10], 0),
      startBell: set.startBell === true,
      clock24: set.clock24 === true,
      theme: pick(set.theme, ["auto", "light", "dark"] as const, "auto"),
      view: pick(set.view, ["day", "week"] as const, "day"),
    },
  };
}

/** Marks a sample day that was moved to the current hour. */
export const MOVED = "Moved to the current time, so you can see it running";

/** A believable week, for looking around before setting anything up. */
export function sampleData(today = isoOf(new Date()), now?: number): Data {
  const d = emptyData(today);
  const make = (id: string, name: string, rows: [string, string, string, string, boolean?][]): Schedule => ({
    id, name,
    blocks: rows.map(([n, a, b, color, pinned], i) => ({
      id: `${id}${i}`, name: n, start: parseTime(a)!, end: parseTime(b)!, color, alert: true, ...(pinned ? { pinned } : {}),
    })),
  });
  d.schedules = [
    make("reg", "Regular day", [
      ["Homeroom", "07:45", "07:55", "#C3C8D4"], ["Reading", "07:58", "08:51", "#FF7B6E"], ["Math", "08:54", "09:47", "#5BB8FF"],
      ["Elective", "09:50", "10:43", "#C08BFF", true], ["Science", "10:46", "11:25", "#4CC38A"], ["Lunch", "11:25", "11:55", "#FFCF33", true],
      ["Writing", "11:58", "12:51", "#FF9A3D"], ["Social Studies", "12:54", "13:47", "#3FC6C9"], ["Intervention", "13:50", "14:30", "#8C9BFF"],
    ]),
    make("blk", "Block day", [
      ["Homeroom", "07:45", "07:55", "#C3C8D4"], ["Reading", "07:58", "09:28", "#FF7B6E"], ["Science lab", "09:33", "11:03", "#4CC38A"],
      ["Lunch", "11:03", "11:33", "#FFCF33", true], ["Math", "11:38", "13:08", "#5BB8FF"], ["Art", "13:13", "14:30", "#FF8FC0"],
    ]),
    make("early", "Early release", [
      ["Reading", "07:45", "08:25", "#FF7B6E"], ["Math", "08:28", "09:08", "#5BB8FF"], ["Science", "09:11", "09:51", "#4CC38A"],
      ["Writing", "09:54", "10:34", "#FF9A3D"], ["Lunch", "10:34", "11:00", "#FFCF33", true], ["Social Studies", "11:03", "11:45", "#3FC6C9"],
    ]),
  ];
  for (let i = 1; i <= 5; i++) d.week[i].plan = "reg";
  d.rotation = { ...d.rotation, on: true, plans: { A: "reg", B: "blk" } };
  d.daysOff = { [addDays(today, 16)]: "Staff training" };
  if (now !== undefined && momentAt(planFor(d, today).blocks, now).phase !== "class") {
    // Evenings and weekends: move the day to the current time, so there's a countdown to see.
    const { blocks, name } = d.schedules[0];
    const shift = Math.min(Math.max(Math.round(now) - 500, -blocks[0].start), 1439 - blocks[blocks.length - 1].end);
    d.changes = { [today]: { from: name, note: MOVED, blocks: blocks.map((b) => ({ ...b, start: b.start + shift, end: b.end + shift })) } };
  }
  return cleanData(d);
}
