import { useEffect, useRef, useState } from "react";
import { buildDay, type FixedEvent, splits } from "../engine/generate";
import { PALETTE, uid } from "../engine/types";
import { go, guardLeaving } from "../router";
import { saveSchedule, toast, uniqueName, update, useData } from "../store";
import { ColorPick, Field, Icon, Switch, TimeInput } from "../ui/bits";
import { Timeline } from "../ui/timeline";

type Fixed = FixedEvent & { id: string; color: string };
const QUICK: [string, number, number, string][] = [["Lunch", 690, 720, "#FFCF33"], ["Homeroom", 0, 10, "#C3C8D4"], ["Recess", 600, 620, "#A5D64C"], ["Dismissal", -10, 0, "#C3C8D4"]];
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function Builder() {
  const data = useData();
  const [name, setName] = useState("Regular day");
  const [start, setStart] = useState(465);
  const [end, setEnd] = useState(870);
  const [count, setCount] = useState(6);
  const [names, setNames] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [passing, setPassing] = useState(0);
  const [split, setSplit] = useState(true);
  const [fixed, setFixed] = useState<Fixed[]>([{ id: "lunch", name: "Lunch", start: 690, end: 720, color: "#FFCF33" }]);
  const [days, setDays] = useState<number[]>(() => (data.week.every((w) => !w.plan) ? [1, 2, 3, 4, 5] : []));
  const touched = useRef(false);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else touched.current = true; }, [name, start, end, count, names, colors, passing, split, fixed, days]);
  useEffect(() => { guardLeaving(() => touched.current); return () => guardLeaving(null); }, []);

  // Default colors skip the ones lunch and the rest already use.
  const free = PALETTE.slice(0, -1).filter((p) => !fixed.some((f) => f.color === p.hex));
  const color = (i: number) => colors[i] ?? (free.length ? free : PALETTE)[i % (free.length || PALETTE.length)].hex;
  const result = buildDay({ start, end, passing, split, fixed, classes: Array.from({ length: count }, (_, i) => ({ name: names[i], color: color(i) })) });
  const setF = (id: string, p: Partial<Fixed>) => setFixed(fixed.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const put = <T,>(list: T[], i: number, v: T) => { const n = [...list]; n[i] = v; return n; };
  const lo = Math.min(...result.lengths);
  const hi = Math.max(...result.lengths);
  const ok = !result.errors.length && result.blocks.length > 0;

  const save = () => {
    guardLeaving(null);
    const s = saveSchedule({ id: uid(), name: uniqueName(name), blocks: result.blocks.map((b) => ({ ...b, id: uid() })) });
    if (days.length) update((d) => ({ week: d.week.map((w, i) => (days.includes(i) ? { ...w, plan: s.id } : w)) }));
    toast(`Saved ${s.name}`);
    go(days.length ? "/today" : `/schedules/${s.id}`);
  };

  return (
    <main className="page">
      <a className="back" href={data.schedules.length ? "#/schedules" : "#/today"}><Icon name="left" size={18} />Back</a>
      <header className="page-head"><h1>Make equal classes</h1></header>
      <div className="build-grid">
        <div className="stack">
          <section className="card stack">
            <div className="pair">
              <Field label="School starts"><TimeInput label="School starts" value={start} onChange={setStart} /></Field>
              <Field label="School ends"><TimeInput label="School ends" value={end} bad={end <= start} onChange={setEnd} /></Field>
            </div>
            <div className="pair">
              <div className="field"><span>Classes</span>
                <div className="counter">
                  <button className="icon-btn" aria-label="One class fewer" disabled={count === 0} onClick={() => setCount(count - 1)}>–</button>
                  <output>{count}</output>
                  <button className="icon-btn" aria-label="One class more" disabled={count === 16} onClick={() => setCount(count + 1)}><Icon name="plus" size={18} /></button>
                </div>
              </div>
              <Field label="Minutes between classes">
                <select value={passing} onChange={(e) => setPassing(+e.target.value)}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 10].map((n) => <option key={n} value={n}>{n === 0 ? "None" : `${n} min`}</option>)}</select>
              </Field>
            </div>
          </section>
          <section className="card stack">
            <div><h2>Set times</h2><p className="dim">These keep their times. Classes share the rest of the day.</p></div>
            {fixed.map((f) => (
              <div className="extra" key={f.id}>
                <ColorPick value={f.color} name={f.name} onChange={(c) => setF(f.id, { color: c })} />
                <input aria-label="Event name" value={f.name} maxLength={80} placeholder="Name" onChange={(e) => setF(f.id, { name: e.target.value })} />
                <div className="pair">
                  <TimeInput label={`${f.name} starts`} value={f.start} onChange={(v) => setF(f.id, { start: v })} onDone={(p, n) => setF(f.id, { end: Math.min(1439, f.end + n - p) })} />
                  <TimeInput label={`${f.name} ends`} value={f.end} bad={f.end <= f.start} onChange={(v) => setF(f.id, { end: v })} />
                </div>
                <button className="icon-btn" aria-label={`Remove ${f.name}`} onClick={() => setFixed(fixed.filter((x) => x.id !== f.id))}><Icon name="x" /></button>
              </div>
            ))}
            <div className="chips">
              {QUICK.filter(([n]) => !fixed.some((f) => f.name === n)).map(([n, a, z, c]) => (
                <button key={n} className="chip" onClick={() => {
                  const [s, e] = n === "Homeroom" ? [start, start + z] : n === "Dismissal" ? [end + a, end] : [a, z];
                  setFixed([...fixed, { id: uid(), name: n, start: s, end: e, color: c }]);
                }}><Icon name="plus" size={16} />{n}</button>
              ))}
              <button className="chip" onClick={() => { const s = Math.min(start + 120, 1409); setFixed([...fixed, { id: uid(), name: "", start: s, end: s + 30, color: "#C3C8D4" }]); }}><Icon name="plus" size={16} />Something else</button>
            </div>
            <Switch label="Equal minutes for every class" note={split ? ["On, so a class may stop for a set time and start again after it.", ...splits(result.blocks)].join(" ") : "Off, so classes stay in one piece and some may be longer than others."} on={split} onChange={setSplit} />
          </section>
          {count > 0 && (
            <section className="card stack">
              <h2>Class names</h2>
              <div className="names">
                {Array.from({ length: count }, (_, i) => (
                  <div key={i}><ColorPick value={color(i)} name={names[i] || `Period ${i + 1}`} onChange={(c) => setColors(put(colors, i, c))} />
                    <input aria-label={`Name of class ${i + 1}`} value={names[i] ?? ""} maxLength={80} placeholder={`Period ${i + 1}`} onChange={(e) => setNames(put(names, i, e.target.value))} /></div>
                ))}
              </div>
            </section>
          )}
        </div>
        <div className="stack build-result">
          <section className="card stack">
            <div aria-live="polite">
              {result.errors.map((e) => <p key={e} className="note bad"><Icon name="warn" size={18} />{e}</p>)}
              {ok && count > 0 && <p className="lengths"><b>{lo === hi ? `${lo} min` : `${lo}–${hi} min`}</b> for each class</p>}
            </div>
            {result.notes.map((n) => <p key={n} className="note"><Icon name="warn" size={18} />{n}</p>)}
            {ok && <Timeline lanes={[{ iso: "preview", blocks: result.blocks }]} />}
          </section>
          <section className="card stack">
            <Field label="Schedule name"><input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
            <div className="field"><span>Use it on</span>
              <div className="day-chips">
                {[1, 2, 3, 4, 5, 6, 0].map((i) => <button key={i} aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((d) => d !== i) : [...days, i])}>{SHORT[i]}</button>)}
              </div>
              {days.some((i) => data.week[i].plan) && <small>Replaces what's on {days.filter((i) => data.week[i].plan).map((i) => SHORT[i]).join(", ")} now.</small>}
            </div>
            <button className="btn primary big" disabled={!ok} onClick={save}>Save schedule</button>
          </section>
        </div>
      </div>
    </main>
  );
}
