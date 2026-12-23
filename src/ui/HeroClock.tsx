import { useEffect, useState } from "react";
import { AppleClock } from "../../app/src/ui/clock";
import { sampleAt } from "./sampleDay";

const SAMPLE = new Date(2026, 0, 5, 10, 8, 20); // what the page shows until its script runs

/** The classroom clock, on the visitor's own time, following a sample school day. */
export function HeroClock() {
  const [now, setNow] = useState(SAMPLE);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const { title, note, color, until } = sampleAt(now);
  return (
    <figure className="hero-clock">
      <AppleClock now={now} until={until} color={color ?? "#fff"} />
      <figcaption>{color && <i style={{ background: color }} />}<span><b>{title}</b> {note}</span></figcaption>
    </figure>
  );
}
