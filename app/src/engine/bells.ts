import { isDuty } from "./duty";
import { planFor, rotationLetters, startsInside, studentPlan, type DayPlan } from "./resolve";
import { addDays, formatDuration, formatTime, instant } from "./time";
import type { Data, ISODate, Minutes, Settings } from "./types";

export interface Bell {
  at: Minutes;
  kind: "end" | "warn" | "start";
  title: string;
  body: string;
}

/** Every bell for one day. Classes ending together ring once. */
export function bellsFor(plan: DayPlan, s: Settings): Bell[] {
  if (!plan.alerts || plan.off) return [];
  const out = new Map<string, Bell & { names: string[] }>();
  const add = (at: number, kind: Bell["kind"], name: string) => {
    const k = `${at}${kind}`;
    const b = out.get(k);
    if (b) b.names.push(name);
    else out.set(k, { at, kind, title: "", body: "", names: [name] });
  };
  for (const b of plan.blocks) {
    if (!b.alert) continue;
    add(b.end, "end", b.name);
    if (s.warn > 0 && b.end - s.warn > b.start) add(b.end - s.warn, "warn", b.name);
    if (s.startBell && !plan.blocks.some((o) => o.end === b.start && o.alert)) add(b.start, "start", b.name);
  }
  return [...out.values()]
    .map(({ names, ...b }) => {
      const who = names.join(" and ");
      const next = plan.blocks.find((x) => x.start >= b.at && !names.includes(x.name) && !startsInside(x, plan.blocks));
      const still = plan.blocks.find((x) => x.start < b.at && x.end > b.at && !names.includes(x.name) && !isDuty(x, plan.blocks));
      const title =
        b.kind === "end" ? `${who} ${names.length > 1 ? "have" : "has"} ended`
        : b.kind === "warn" ? `${formatDuration(s.warn)} left in ${who}`
        : `${who} is starting`;
      const body = b.kind === "start" ? plan.title
        : still ? `${still.name} is still on, until ${formatTime(still.end, s.clock24)}`
        : next ? `Next: ${next.name} at ${formatTime(next.start, s.clock24)}` : "That's the end of the day.";
      return { ...b, title, body };
    })
    .sort((a, b) => a.at - b.at);
}

export interface TimedBell extends Bell {
  iso: ISODate;
  time: number; // epoch ms
}

export function upcomingBells(data: Data, from: ISODate, days: number, after: number, students = false): TimedBell[] {
  const letters = rotationLetters(data.rotation, data.daysOff);
  const out: TimedBell[] = [];
  for (let i = 0; i < days; i++) {
    const iso = addDays(from, i);
    const plan = planFor(data, iso, letters);
    for (const b of bellsFor(students ? studentPlan(plan) : plan, data.settings)) {
      const time = instant(iso, b.at).getTime();
      if (time > after) out.push({ ...b, iso, time });
    }
  }
  return out;
}
