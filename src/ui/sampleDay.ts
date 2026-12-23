import { buildDay } from "../../app/src/engine/generate";
import { momentAt } from "../../app/src/engine/resolve";
import { formatTime, isoOf, minutesNow, weekday } from "../../app/src/engine/time";
import type { Block } from "../../app/src/engine/types";
import { BREAKS, CLASSES, fixedEvents, t } from "./Day";

export interface SampleDay { name: string; blocks: Block[] }
export interface SampleMoment { title: string; note: string; color: string | null; until: number | null }

const OUT = t("15:00");
/** The day the home page's clock follows until the visitor picks another: weekdays, 8:00 to 3:00. */
export const REGULAR: SampleDay = {
  name: "Regular day",
  blocks: buildDay({ start: t("08:00"), end: OUT, classes: CLASSES.slice(0, 5), fixed: fixedEvents(BREAKS), passing: 0, split: false }).blocks,
};

/** What that school day looks like at this moment. Nights and weekends are out of school, like real ones. */
export function sampleAt(now: Date, { name, blocks }: SampleDay = REGULAR): SampleMoment {
  const m = minutesNow(now);
  const day = weekday(isoOf(now));
  const weekend = day === 0 || day === 6;
  const { now: [cls], next, phase } = momentAt(weekend ? [] : blocks, m);
  if (cls) return { title: cls.name, note: `${Math.ceil(cls.end - m)} min left`, color: cls.color, until: cls.end };
  const special = name !== REGULAR.name;
  const at = (b: Block, when = "") => `${b.name} starts ${when}at ${formatTime(b.start).replace(" ", "\u00a0")}`; // keeps 8:00 AM on one line
  if (next) {
    const left = Math.ceil(next.start - m);
    if (left <= 60) return { title: next.name, note: `starts in ${left} min`, color: next.color, until: next.start };
    return { title: special ? `${name}.` : phase === "before" ? "Before school." : "Free time.", note: at(next), color: null, until: null };
  }
  const when = day === 5 || day === 6 ? "Monday" : "tomorrow";
  // Once a regular day would be over too, a delay or a drill can only be for the next school day.
  if (special && (weekend || m >= OUT)) return { title: `${name} ${when}.`, note: at(blocks[0]), color: null, until: null };
  return { title: weekend ? "No school today." : "School's out.", note: at(blocks[0], `${when} `), color: null, until: null };
}
