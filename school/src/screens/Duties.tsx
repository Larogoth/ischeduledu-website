import { useMemo } from "react";
import { formatDuration } from "../../../app/src/engine/time";
import { Icon, TimeInput, plural } from "../../../app/src/ui/bits";
import { busyWith, dutyLoad, fillDuty } from "../engine/hand";
import { review } from "../engine/review";
import { dayNames, shortDays, uid, type Duty, type School } from "../engine/types";
import { change, useSchool } from "../store";
import { Bad, Count, Page } from "../ui/frame";

const COMMON = ["Bus line", "Car line", "Hall duty", "Cafeteria", "Recess", "Bathroom duty"];

function DutyCard({ s, d }: { s: School; d: Duty }) {
  const put = (p: Partial<Duty>, key = "") => change((x) => ({ ...x, duties: x.duties.map((y) => (y.id === d.id ? { ...y, ...p } : y)) }), { key: key && key + d.id });
  const name = (id: string) => s.teachers.find((t) => t.id === id)?.name ?? "";
  return (
    <section className="card stack">
      <div className="card-head">
        <input className="name-input" aria-label="Name of the duty" value={d.name} maxLength={60} onChange={(e) => put({ name: e.target.value }, "duty")} />
        <button className="icon-btn" aria-label={`Remove ${d.name}`} onClick={() => change((x) => ({ ...x, duties: x.duties.filter((y) => y.id !== d.id) }), { say: `Removed ${d.name}` })}><Icon name="trash" /></button>
      </div>
      <div className="duty-set">
        <div className="pair"><TimeInput label={`${d.name} starts`} value={d.start} onChange={(start) => put({ start, end: d.end <= start ? Math.min(1440, start + 5) : d.end }, "ds")} /><TimeInput label={`${d.name} ends`} value={d.end} bad={d.end <= d.start} onChange={(end) => end > d.start && put({ end }, "de")} /></div>
        <div className="line"><span>People needed</span><Count label={`People needed for ${d.name}`} value={d.people} min={1} max={12} onChange={(people) => put({ people })} /></div>
        <button className="btn small" onClick={() => change((x) => fillDuty(x, d.id), { say: `Filled in ${d.name}` })}>Fill in fairly</button>
      </div>
      <div className="duty-days">
        {shortDays(s).map((short, day) => {
          const who = d.who[day] ?? [];
          const put2 = (next: string[]) => put({ who: d.who.map((w, i) => (i === day ? next : w)) });
          const free = s.teachers.filter((t) => !who.includes(t.id)).map((t) => ({ t, busy: busyWith(s, t, day, d, d) }));
          return (
            <div key={day}>
              {short && <h3>{dayNames(s)[day]}</h3>}
              {who.map((id) => <button key={id} className="who" aria-label={`Take ${name(id)} off`} onClick={() => put2(who.filter((x) => x !== id))}>{name(id)}<Icon name="x" size={16} /></button>)}
              <select aria-label={`Add someone to ${d.name}${short ? ` on ${dayNames(s)[day]}` : ""}`} value="" onChange={(e) => e.target.value && put2([...who, e.target.value])}>
                <option value="">{who.length < d.people ? `Add ${d.people - who.length} more` : "Add"}</option>
                <optgroup label="Free then">{free.filter((x) => !x.busy).map(({ t }) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
                <optgroup label="Busy then">{free.filter((x) => x.busy).map(({ t, busy }) => <option key={t.id} value={t.id}>{t.name}, {busy}</option>)}</optgroup>
              </select>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Duties() {
  const s = useSchool();
  const load = useMemo(() => dutyLoad(s), [s]);
  const wrong = useMemo(() => review(s).filter((p) => p.kind === "duty"), [s]);
  const add = (name: string) => {
    const first = Math.min(...s.bells.map((b) => b.slots[0].start)), last = Math.max(...s.bells.map((b) => b.slots[b.slots.length - 1].end));
    const [start, end] = /bus|car/i.test(name) ? [last, Math.min(1440, last + 20)] : [Math.max(0, first - 20), first];
    change((x) => ({ ...x, duties: [...x.duties, { id: uid(), name, start, end, people: 1, who: Array.from({ length: x.days }, () => []) }] }));
  };
  const on = s.teachers.filter((t) => load.get(t.id)).sort((a, b) => load.get(b.id)! - load.get(a.id)!);
  return (
    <Page title="Duties" back={["/schedule", "Schedule"]} about="Optional. Bus line, hall duty, recess. They go in each teacher's link, and never on a class's door sign.">
      <section className="card stack">
        <h2>Add a duty</h2>
        <div className="chips">{COMMON.filter((n) => !s.duties.some((d) => d.name === n)).map((n) => <button key={n} className="chip" onClick={() => add(n)}><Icon name="plus" size={16} />{n}</button>)}<button className="chip" onClick={() => add("New duty")}><Icon name="plus" size={16} />Something else</button></div>
      </section>
      {wrong.map((p, i) => <Bad key={i}>{p.text}</Bad>)}
      {s.duties.map((d) => <DutyCard key={d.id} s={s} d={d} />)}
      {on.length > 0 && (
        <section className="card stack"><h2>Who does how much</h2>
          <ul className="load">{on.map((t) => <li key={t.id}><b>{t.name}</b><p><i style={{ width: `${(load.get(t.id)! / load.get(on[0].id)!) * 100}%` }} /></p><span>{formatDuration(load.get(t.id)!)}{s.cycle === "week" ? " a week" : ""}</span></li>)}</ul>
          {on.length < s.teachers.length && <p className="dim">{plural(s.teachers.length - on.length, "teacher")} {s.teachers.length - on.length === 1 ? "has" : "have"} no duties.</p>}
        </section>
      )}
    </Page>
  );
}
