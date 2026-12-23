import { useEffect, useState } from "react";
import { AppleClock } from "../../app/src/ui/clock";
import { CLASSES } from "./Day";

const SAMPLE = new Date(2026, 0, 5, 10, 8, 20); // what the page shows until its script runs

/** The classroom clock, running on the visitor's own time with a pretend class. */
export function HeroClock() {
  const [now, setNow] = useState(SAMPLE);
  const [end, setEnd] = useState(630);
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const m = d.getHours() * 60 + d.getMinutes();
      setNow(d);
      setEnd((e) => (e > m && e - m <= 32 ? e : Math.ceil((m + 13) / 5) * 5));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(1, Math.ceil(end - (now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60)));
  const cls = CLASSES[1];
  return (
    <figure className="hero-clock">
      <AppleClock now={now} until={end} color={cls.color} />
      <figcaption><i style={{ background: cls.color }} /><b>{cls.name}</b> {left} min left</figcaption>
    </figure>
  );
}
