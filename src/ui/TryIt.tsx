import { useEffect, useMemo, useState } from "react";
import { buildDay } from "../../app/src/engine/generate";
import { inputTime, parseTime } from "../../app/src/engine/time";
import { BREAKS, CLASSES, DayStrip, evenness, fixedEvents, t, type Fixed } from "./Day";
import type { SampleDay } from "./sampleDay";

const DAYS: { name: string; start: string; end: string; fixed: Fixed[] }[] = [
  { name: "Regular day", start: "08:00", end: "15:00", fixed: BREAKS },
  { name: "Two-hour delay", start: "10:00", end: "15:00", fixed: BREAKS },
  { name: "Morning assembly", start: "08:00", end: "15:00", fixed: [["Assembly", "09:00", "09:45"], ...BREAKS] },
  { name: "Fire drill", start: "08:00", end: "15:00", fixed: [["Fire drill", "10:15", "10:35"], ...BREAKS] },
  { name: "Early release", start: "08:00", end: "12:30", fixed: [["Lunch", "11:15", "11:45"]] },
];

/** The app's real scheduler, on the website. `onDay` hears about every day that works out. */
export function TryIt({ first = "Regular day", onDay }: { first?: string; onDay?: (day: SampleDay) => void }) {
  const [day, setDay] = useState(DAYS.find((d) => d.name === first) ?? DAYS[0]);
  const [start, setStart] = useState(t(day.start));
  const [end, setEnd] = useState(t(day.end));
  const [count, setCount] = useState(5);
  const r = useMemo(() => {
    const made = buildDay({ start, end, classes: CLASSES.slice(0, count), fixed: fixedEvents(day.fixed), passing: 0, split: false });
    return { ...made, blocks: made.blocks.filter((b) => b.end > start && b.start < end) };
  }, [day, start, end, count]);
  const { blocks } = r;
  useEffect(() => { if (!r.errors.length && r.blocks.length) onDay?.({ name: day.name, blocks: r.blocks }); }, [r, day, onDay]);
  const time = (label: string, value: number, set: (m: number) => void) => (
    <label>{label}<input type="time" value={inputTime(value)} onChange={(e) => { const m = parseTime(e.target.value); if (m !== null) set(m); }} /></label>
  );
  const open = async () => {
    const { encodeShare } = await import("../../app/src/engine/share");
    location.href = `/app/#/import?${encodeShare({ id: "try", name: day.name, blocks })}`;
  };
  return (
    <section className="try" id="try" aria-labelledby="try-title">
      <h2 id="try-title">What kind of day is it?</h2>
      <div className="chips">
        {DAYS.map((d) => <button key={d.name} type="button" aria-pressed={d === day} onClick={() => { setDay(d); setStart(t(d.start)); setEnd(t(d.end)); }}>{d.name}</button>)}
      </div>
      {r.errors.length ? <p className="try-error" role="alert">{r.errors[0]}</p> : <DayStrip blocks={blocks} from={Math.min(480, start)} to={Math.max(900, end)} />}
      <div className="try-foot">
        <div className="try-set">
          {time("School starts", start, setStart)}
          {time("School ends", end, setEnd)}
          <div role="group" aria-label="Classes"><span>Classes</span>
            <div className="count">
              <button type="button" aria-label="One class fewer" disabled={count === 1} onClick={() => setCount(count - 1)}>–</button>
              <output>{count}</output>
              <button type="button" aria-label="One class more" disabled={count === CLASSES.length} onClick={() => setCount(count + 1)}>+</button>
            </div>
          </div>
        </div>
        {!r.errors.length && <p className="try-sum" aria-live="polite"><b>{evenness(r.lengths)}</b>{day.fixed.some(([n]) => n === "Lunch") && " and lunch stays put"}</p>}
        <button type="button" className="btn primary" disabled={!!r.errors.length} onClick={() => void open()}>Keep this schedule</button>
      </div>
    </section>
  );
}
