import { buildDay } from "../../app/src/engine/generate";
import { momentAt } from "../../app/src/engine/resolve";
import { formatTime, minutesNow, weekday, isoOf } from "../../app/src/engine/time";
import { CLASSES, fixedEvents, t } from "./Day";

/** The school day the home page's clock follows: weekdays, 8:00 to 3:00. */
const DAY = buildDay({ start: t("08:00"), end: t("15:00"), classes: CLASSES.slice(0, 5), fixed: fixedEvents([["Lunch", "11:45", "12:15"], ["Recess", "12:15", "12:30"]]), passing: 0, split: false }).blocks;

export interface SampleMoment { title: string; note: string; color: string | null; until: number | null }

/** What that school day looks like at this moment. Nights and weekends are out of school, like real ones. */
export function sampleAt(now: Date): SampleMoment {
  const m = minutesNow(now);
  const day = weekday(isoOf(now));
  const weekend = day === 0 || day === 6;
  const { now: [cls], phase } = momentAt(weekend ? [] : DAY, m);
  if (cls) return { title: cls.name, note: `${Math.ceil(cls.end - m)} min left`, color: cls.color, until: cls.end };
  const [first] = DAY;
  const at = `${first.name} starts`;
  const time = formatTime(first.start).replace(" ", "\u00a0"); // keeps 8:00 AM on one line
  if (phase === "before") {
    const left = Math.ceil(first.start - m);
    return left <= 60 ? { title: first.name, note: `starts in ${left} min`, color: first.color, until: first.start } : { title: "Before school.", note: `${at} at ${time}`, color: null, until: null };
  }
  const when = day === 5 || day === 6 ? "Monday" : "tomorrow";
  return { title: weekend ? "No school today." : "School's out.", note: `${at} ${when} at ${time}`, color: null, until: null };
}
