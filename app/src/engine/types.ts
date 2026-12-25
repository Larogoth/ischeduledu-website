/** Minutes after local midnight. Every time in the app is a wall-clock time, never a Date. */
export type Minutes = number;
/** Local calendar date, "YYYY-MM-DD". */
export type ISODate = string;

export interface Block {
  id: string;
  name: string;
  start: Minutes;
  end: Minutes;
  color: string; // hex
  alert: boolean;
  /** Stays put when the day is re-fitted (lunch, recess, assembly). */
  pinned?: boolean;
  /** Set by hand: a duty for the teacher only, a duty students may see, or not a duty. Otherwise worked out in duty.ts. */
  duty?: "me" | "all" | "no";
}

export interface Schedule {
  id: string;
  name: string;
  blocks: Block[];
  /** The school and person it came from, when the office sent it. A newer copy then replaces it. */
  from?: string;
  /** Times the office made for a delay or an assembly, and the days of the cycle they're for, one bit each. */
  special?: { name: string; cycle: "same" | "week" | "letters"; days: number };
}

export interface Rotation {
  on: boolean;
  days: number; // 2 = A/B, 3 = A/B/C ...
  start: ISODate;
  end: ISODate;
  /** shift: a day off pushes every later letter back. hold: letters stay on their dates. */
  dayOff: "shift" | "hold";
  /** letter -> schedule id */
  plans: Record<string, string | null>;
}

export interface DayChange {
  note: string;
  blocks: Block[];
  /** Name of the schedule it was made from. */
  from: string;
}

export interface Settings {
  sound: "ding" | "bell" | "chime" | "none";
  volume: number; // 0..1
  /** Keep ringing until stopped (like the iPhone alarm) instead of once. */
  insist: boolean;
  warn: number; // minutes before the end, 0 = off
  startBell: boolean;
  clock24: boolean;
  theme: "auto" | "light" | "dark";
  view: "day" | "week";
}

export interface Data {
  v: 1;
  schedules: Schedule[];
  /** index 0 = Sunday */
  week: { plan: string | null; alerts: boolean }[];
  rotation: Rotation;
  daysOff: Record<ISODate, string>;
  changes: Record<ISODate, DayChange>;
  /** A different saved schedule for one date. */
  swaps: Record<ISODate, string>;
  settings: Settings;
}

export const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export const PALETTE: { name: string; hex: string }[] = [
  { name: "Sky", hex: "#5BB8FF" },
  { name: "Tangerine", hex: "#FF9A3D" },
  { name: "Leaf", hex: "#4CC38A" },
  { name: "Violet", hex: "#C08BFF" },
  { name: "Sun", hex: "#FFCF33" },
  { name: "Coral", hex: "#FF7B6E" },
  { name: "Teal", hex: "#3FC6C9" },
  { name: "Pink", hex: "#FF8FC0" },
  { name: "Periwinkle", hex: "#8C9BFF" },
  { name: "Lime", hex: "#A5D64C" },
  { name: "Stone", hex: "#C3C8D4" },
];

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
