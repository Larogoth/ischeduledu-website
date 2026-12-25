import { useState } from "react";
import { formatRange } from "../../../app/src/engine/time";
import { useData } from "../../../app/src/store";
import { Icon } from "../../../app/src/ui/bits";
import { copyText } from "../../../app/src/ui/files";
import { coverText, fillGaps, gapsFor, helpersFor } from "../engine/hand";
import { dayNames, type School } from "../engine/types";

/** Who can take whose class while someone is out. Nothing here changes the schedule. */
export function Cover({ s, day }: { s: School; day: number }) {
  const { clock24 } = useData().settings;
  const [out, setOut] = useState<string[]>([]);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const name = (id: string) => s.teachers.find((t) => t.id === id)?.name ?? "";
  const here = out.filter((id) => name(id));
  const gaps = gapsFor(s, day, here);
  // A pick only counts while that person is still free then.
  const ok = Object.fromEntries(gaps.flatMap((g) => { const p = picks[g.key]; return p && (p === "sub" || helpersFor(s, day, here, g, {}, []).some((t) => t.id === p)) ? [[g.key, p]] : []; }));
  return (
    <section className="card stack">
      <h2>Is someone out?</h2>
      <div className="chips">
        {here.map((id) => <button key={id} className="chip" aria-pressed onClick={() => setOut(out.filter((x) => x !== id))}>{name(id)}<Icon name="x" size={16} /></button>)}
        <select className="chip-select" aria-label="Who's out" value="" onChange={(e) => e.target.value && setOut([...here, e.target.value])}><option value="">{here.length ? "Someone else" : "Choose a teacher"}</option>{s.teachers.filter((t) => !out.includes(t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </div>
      {here.length > 0 && (!gaps.length ? <p className="dim">Nothing to cover{s.days > 1 ? ` on ${dayNames(s)[day]}` : ""}.</p> : <>
        <ul className="gaps">{gaps.map((g) => {
          const who = helpersFor(s, day, here, g, ok, gaps);
          return (
            <li key={g.key}><span><b>{g.what}</b>{g.room && <small>{/^\d/.test(g.room) ? `Room ${g.room}` : g.room}</small>}</span><span className="dim">{g.when}, {formatRange(g.start, g.end, clock24)}</span>
              {g.there ? <span>{g.there} is already there</span> : <select aria-label={`Who covers ${g.what}`} value={ok[g.key] ?? ""} onChange={(e) => setPicks({ ...ok, [g.key]: e.target.value })}><option value="">{who.length ? "Choose" : "Nobody is free"}</option>{who.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}<option value="sub">A sub</option></select>}
            </li>
          );
        })}</ul>
        <div className="head-tools"><button className="btn primary" onClick={() => setPicks(fillGaps(s, day, here, ok))}>Fill in for me</button><button className="btn" onClick={() => copyText(coverText(s, day, here, ok, clock24), "Coverage")}><Icon name="copy" />Copy to send</button></div>
        <p className="dim">It asks people on planning, starting with whoever gives up the least.</p>
      </>)}
    </section>
  );
}
