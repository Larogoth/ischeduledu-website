import { useEffect, useRef, useState } from "react";
import { Sheet } from "../../../app/src/ui/dialogs";
import { plural } from "../../../app/src/ui/bits";
import { build, type BuildOptions, type Result } from "../engine/solve";
import type { School } from "../engine/types";

export interface Job { school: School; options: BuildOptions; done: (r: Result) => void }
const rest = () => new Promise((r) => setTimeout(r));

/** Works on the schedule a few milliseconds at a time, so the page never freezes. */
export function Working({ job, onClose }: { job: Job; onClose: () => void }) {
  const [tries, setTries] = useState(0);
  const enough = useRef(false);
  useEffect(() => {
    let gone = false;
    void (async () => {
      const it = build(job.school, job.options);
      let best: Result | null = null;
      for (let next = performance.now() + 60; !gone;) {
        const r = it.next();
        if (r.done) { best = r.value; break; }
        best = r.value.best;
        if (enough.current) break;
        if (performance.now() > next) { setTries(r.value.tries); await rest(); next = performance.now() + 60; }
      }
      if (!gone && best) { onClose(); job.done(best); }
    })();
    return () => { gone = true; };
  // One run for each job.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);
  return (
    <Sheet title="Making the schedule" onClose={() => { enough.current = true; }} foot={<button className="btn" onClick={() => { enough.current = true; }}>Stop and use the best so far</button>}>
      <div className="working" role="status"><i /><p>{tries ? `Tried ${plural(tries, "way")} so far. This takes a few seconds.` : "Working it out."}</p></div>
    </Sheet>
  );
}
