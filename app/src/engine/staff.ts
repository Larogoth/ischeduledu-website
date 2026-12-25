/* eslint-disable @typescript-eslint/no-explicit-any -- reads links of unknown shape */
import * as pako from "pako";
import { inOrder } from "./duty";
import { weekday } from "./time";
import { LETTERS, PALETTE, uid, type Block, type Data, type ISODate, type Schedule } from "./types";

// One link for a whole staff. The office makes it in the school schedule maker, each teacher opens it,
// picks their name, and has their own days here. A long link has everything inside it, so nothing is stored
// online. A short one opens a locked copy that is: see online.ts.

/** class, lunch, quiet (planning, homeroom) or a duty that's only for the teacher. */
export type What = "class" | "lunch" | "quiet" | "duty";
export interface Entry { name: string; start: number; end: number; what: What }
export interface Plan {
  /** The days of the cycle it's for, one bit each. */
  days: number;
  /** Empty for a usual day, or "Two-hour delay". */
  kind: string;
  entries: Entry[];
}
export interface Person { name: string; plans: Plan[] }
export interface Pack {
  school: string;
  cycle: "same" | "week" | "letters";
  /** Days in the cycle. */
  days: number;
  /** First and last day of school, for A/B days. Empty when the office didn't say. */
  from: ISODate;
  to: ISODate;
  people: Person[];
}

const CYCLES = ["same", "week", "letters"] as const;
const WHATS: What[] = ["class", "lunch", "quiet", "duty"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri"], WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const toText = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** Anything that can be written as JSON, small enough for a link. */
export const pack = (value: unknown): string => toText(pako.deflateRaw(new TextEncoder().encode(JSON.stringify(value)), { level: 9 }));
export function unpack(text: string): unknown {
  try {
    const zip = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "")), (c) => c.charCodeAt(0));
    // A small link must not be able to fill the memory.
    const parts: Uint8Array[] = [];
    let size = 0;
    const z = new pako.Inflate({ raw: true });
    z.onData = (c) => { size += c.length; if (size > 3_000_000) throw new Error(); parts.push(c); };
    z.push(zip, true);
    if (z.err || !size) throw new Error();
    const all = new Uint8Array(size);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    return JSON.parse(new TextDecoder().decode(all));
  } catch {
    throw new Error("The link is cut off or damaged. Ask for it to be sent again.");
  }
}

/** Names and times are listed once and then pointed at, since a staff shares most of them. */
export function encodeStaff(p: Pack): string {
  const words: string[] = [], times: string[] = [], kinds: string[] = [];
  const at = (list: string[], x: string) => { const i = list.indexOf(x); return i < 0 ? list.push(x) - 1 : i; };
  const people = p.people.map((x) => [x.name, ...x.plans.map((d) => [d.days, at(kinds, d.kind), ...d.entries.flatMap((e) => [at(words, WHATS.indexOf(e.what) + e.name), at(times, `${e.start}-${e.end}`)])])]);
  return `school=${pack([1, p.school, CYCLES.indexOf(p.cycle), p.days, p.from, p.to, kinds, words, times.flatMap((t) => t.split("-").map(Number)), people])}`;
}

export const isStaffLink = (text: string) => /(^|[?&#\s])school=[\w-]/.test(text);

export function decodeStaff(text: string): Pack {
  const raw = unpack(/(?:^|[?&#\s])school=([\w-]+)/.exec(text)?.[1] ?? "") as any;
  const list = (x: unknown, most: number): any[] => (Array.isArray(x) ? x.slice(0, most) : []);
  const str = (x: unknown, most = 80) => String(x ?? "").slice(0, most);
  const date = (x: unknown) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : "");
  if (!Array.isArray(raw) || raw[0] !== 1) throw new Error("This link was made with a newer version. Update iSchedulEDU and open it again.");
  const [, school, cycle, days, from, to, kinds, words, times, people] = raw;
  const pack: Pack = { school: str(school) || "My school", cycle: CYCLES[cycle] ?? "same", days: Number.isInteger(days) && days > 0 && days <= 8 ? days : 1, from: date(from), to: date(to), people: [] };
  for (const x of list(people, 500)) {
    const plans = list(list(x, 200).slice(1), 200).flatMap((d): Plan[] => {
      const entries: Entry[] = [];
      for (let i = 2; Array.isArray(d) && i + 1 < Math.min(d.length, 162); i += 2) {
        const word = str(words?.[d[i]], 81), start = times?.[d[i + 1] * 2], end = times?.[d[i + 1] * 2 + 1];
        if (word.length > 1 && WHATS[+word[0]] && Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end <= 1440 && end > start) entries.push({ what: WHATS[+word[0]], name: word.slice(1), start, end });
      }
      return entries.length && Number.isInteger(d[0]) && d[0] > 0 ? [{ days: d[0], kind: str(kinds?.[d[1]], 40), entries }] : [];
    });
    if (plans.length) pack.people.push({ name: str(x[0]) || "Teacher", plans });
  }
  if (!pack.people.length) throw new Error("There's nobody's schedule in that link.");
  return pack;
}

// ---- as schedules ----

const LUNCH = "#FFCF33", DUTY = "#FF9A3D", QUIET = "#C3C8D4";
const COLORS = PALETTE.map((p) => p.hex).filter((c) => c !== LUNCH && c !== QUIET);
/** Each class gets its own color, the same one on every day. */
export function painter() {
  const used = new Map<string, string>();
  return (e: Pick<Entry, "name" | "what">) => {
    if (e.what !== "class") return e.what === "lunch" ? LUNCH : e.what === "duty" ? DUTY : QUIET;
    if (!used.has(e.name)) used.set(e.name, COLORS[used.size % COLORS.length]);
    return used.get(e.name)!;
  };
}
export const blocksOf = (entries: Entry[], paint: ReturnType<typeof painter>, id: (i: number) => string = uid): Block[] =>
  inOrder(entries.map((e, i) => ({ id: id(i), name: e.name.slice(0, 80), start: e.start, end: e.end, color: paint(e), alert: true, ...(e.what === "duty" ? { duty: "me" as const } : {}) })));

const on = (mask: number, d: number) => (mask >> d & 1) === 1;
/** "Mon, Wed, Fri" or "A day". Nothing when it's every day. */
export function daysLabel(p: Pick<Pack, "cycle" | "days">, mask: number): string {
  const mine = Array.from({ length: p.days }, (_, d) => d).filter((d) => on(mask, d));
  if (p.cycle === "same" || mine.length === p.days) return "";
  if (p.cycle === "week") return mine.length === 1 ? WEEKDAYS[mine[0]] : mine.map((d) => WEEK[d]).join(", ");
  return `${mine.map((d) => LETTERS[d]).join(" and ")} day${mine.length > 1 ? "s" : ""}`;
}

export interface Ready { schedule: Schedule; plan: Plan }
/** One person's days as schedules: the usual ones first, then delays and the like. */
export function schedulesFor(p: Pack, person: Person): Ready[] {
  const paint = painter();
  return [...person.plans].sort((a, b) => +!!a.kind - +!!b.kind).map((plan) => {
    const days = daysLabel(p, plan.days);
    return { plan, schedule: { id: uid(), name: plan.kind ? [plan.kind, days].filter(Boolean).join(", ") : days || "School day", blocks: blocksOf(plan.entries, paint), from: `${p.school}|${person.name}`, ...(plan.kind ? { special: { name: plan.kind, cycle: p.cycle, days: plan.days } } : {}) } };
  });
}

/** "Mrs. Diaz-Lee" → "mrs-diaz-lee", for the end of a short link. */
export const slugOf = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Who a link is for, when it says and only one person fits. */
export function whoIn(p: Pack, slug: string): number {
  const fit = p.people.flatMap((x, i) => (slug && slugOf(x.name) === slug ? [i] : []));
  return fit.length === 1 ? fit[0] : -1;
}

export const schoolOf = (from: string) => from.slice(0, from.lastIndexOf("|"));
/** The delays and assemblies that fit a date. letter: that date's A/B letter, if it has one. */
export const specialsFor = (d: Data, iso: ISODate, letter: string | null): Schedule[] => d.schedules.filter(({ special: x }) =>
  x && (x.cycle === "same" || (x.cycle === "week" ? weekday(iso) % 6 !== 0 && on(x.days, weekday(iso) - 1) : !!letter && on(x.days, LETTERS.indexOf(letter)))));

/**
 * Puts one person's days in with what they have. A copy from the same school is replaced, and keeps its
 * place in the week. use: these become the school days, so today shows up right away.
 */
export function moveIn(d: Data, p: Pack, person: Person, use: boolean): Partial<Data> {
  const old = d.schedules.filter((s) => s.from?.startsWith(`${p.school}|`) && (use || s.from === `${p.school}|${person.name}`));
  const rest = d.schedules.filter((s) => !old.includes(s));
  const taken = new Set(rest.map((s) => s.name.toLowerCase()));
  const made = schedulesFor(p, person).map(({ schedule, plan }) => {
    let name = schedule.name;
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${schedule.name} ${i}`;
    taken.add(name.toLowerCase());
    return { plan, schedule: { ...schedule, name, id: old.find((s) => s.name === name)?.id ?? schedule.id } };
  });
  const schedules = [...rest, ...made.map((m) => m.schedule)];
  const known = new Set(schedules.map((s) => s.id));
  const keep = (id: string | null) => (id && known.has(id) ? id : null);
  const usual = (day: number) => made.find((m) => !m.plan.kind && on(m.plan.days, day))?.schedule.id ?? null;
  const swaps = Object.fromEntries(Object.entries(d.swaps).filter(([, id]) => known.has(id)));
  const week = d.week.map((w) => ({ ...w, plan: keep(w.plan) }));
  const plans = Object.fromEntries(Object.entries(d.rotation.plans).map(([l, id]) => [l, keep(id)]));
  if (!use) return { schedules, week, swaps, rotation: { ...d.rotation, plans } };
  if (p.cycle === "letters") {
    const dates = p.from && p.to && p.to > p.from ? { start: p.from, end: p.to } : {};
    return { schedules, week, swaps, rotation: { ...d.rotation, ...dates, on: true, days: p.days, plans: Object.fromEntries(LETTERS.map((l, i) => [l, i < p.days ? usual(i) : null])) } };
  }
  return { schedules, swaps, week: week.map((w, i) => (i % 6 ? { ...w, plan: usual(p.cycle === "week" ? i - 1 : 0) } : w)), rotation: { ...d.rotation, on: false, plans } };
}
