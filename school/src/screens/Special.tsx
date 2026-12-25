import { useState } from "react";
import { formatDuration } from "../../../app/src/engine/time";
import { painter } from "../../../app/src/engine/staff";
import { useData } from "../../../app/src/store";
import { Field, Icon, TimeInput } from "../../../app/src/ui/bits";
import { teacherDay } from "../engine/days";
import { PRESETS, fromPreset, newSpecial, onDay, squeeze, troubles } from "../engine/special";
import { brief } from "../engine/time";
import { has, type SpecialDay } from "../engine/types";
import { change, useSchool } from "../store";
import { Bad, Chips, Page } from "../ui/frame";

export function Special() {
  const s = useSchool();
  const { clock24 } = useData().settings;
  const [at, setAt] = useState<string>("");
  const [who, setWho] = useState("");
  const [hand, setHand] = useState(false);
  const day = s.specialDays.find((d) => d.id === at) ?? s.specialDays[0];
  const usual = !day || at === "usual";
  const put = (p: Partial<SpecialDay>, key = "") => change((x) => ({ ...x, specialDays: x.specialDays.map((d) => (d.id === day.id ? { ...d, ...p } : d)) }), { key: key && key + day.id });
  const add = (d: SpecialDay) => { change((x) => ({ ...x, specialDays: [...x.specialDays, d] })); setAt(d.id); setHand(false); };
  const world = usual ? s : onDay(s, day);
  const t = s.teachers.find((x) => x.id === who) ?? s.teachers.find((x) => s.lessons.some((l) => l.slot && l.teachers.includes(x.id)));
  const busy = t ? Array.from({ length: s.days }, (_, d) => d).find((d) => s.lessons.some((l) => l.slot && l.teachers.includes(t.id) && has(l.days, d))) ?? 0 : 0;
  const wrong = usual ? [] : troubles(s, day);
  const paint = painter();
  const left = PRESETS.filter((p) => !s.specialDays.some((d) => d.name === p.name));
  const event = !usual && day.event;
  return (
    <Page title="Delays and early release" back={["/day", "The day"]} about={`Make these once for the whole building. Each teacher gets them in the same link as their normal day, ready to switch to on a snow day.`}>
      <div className="chips" role="group" aria-label="Kind of day">
        <button className="chip" aria-pressed={usual} onClick={() => setAt("usual")}>Normal day</button>
        {s.specialDays.map((d) => <button key={d.id} className="chip" aria-pressed={!usual && d === day} onClick={() => { setAt(d.id); setHand(false); }}>{d.name}</button>)}
      </div>
      <section className="card stack">
        <h2>Add one</h2>
        <div className="head-tools">
          {left.map((p) => <button key={p.name} className="btn small" onClick={() => add(fromPreset(s, p))}><Icon name="plus" size={18} />{p.name}</button>)}
          <button className="btn small" onClick={() => add(newSpecial(`Special day ${s.specialDays.length + 1}`))}><Icon name="plus" size={18} />Something else</button>
        </div>
      </section>
      {!usual && (
        <section className="card stack">
          <div className="card-head">
            <input className="name-input" aria-label="Name of the day" value={day.name} maxLength={40} onChange={(e) => put({ name: e.target.value }, "name")} />
            <button className="icon-btn" aria-label={`Remove ${day.name}`} onClick={() => change((x) => ({ ...x, specialDays: x.specialDays.filter((d) => d !== day) }), { say: `Removed ${day.name}` })}><Icon name="trash" /></button>
          </div>
          <div className="split">
            <Field label="School starts"><select value={day.late} onChange={(e) => put({ late: +e.target.value, set: {} })}>{steps(day.late).map((n) => <option key={n} value={n}>{n ? `${formatDuration(n)} late` : "On time"}</option>)}</select></Field>
            <Field label="School lets out"><select value={day.early} onChange={(e) => put({ early: +e.target.value, set: {} })}>{steps(day.early).map((n) => <option key={n} value={n}>{n ? `${formatDuration(n)} early` : "On time"}</option>)}</select></Field>
          </div>
          {event ? (
            <ul className="slots"><li className="fixed">
              <input aria-label="Name of the event" value={event.name} maxLength={60} onChange={(e) => put({ event: { ...event, name: e.target.value } }, "event")} />
              <TimeInput label={`${event.name} starts`} value={event.start} onChange={(start) => put({ event: { ...event, start, end: Math.max(event.end, Math.min(1440, start + 5)) }, set: {} }, "estart")} onDone={(p, n) => put({ event: { ...event, start: n, end: Math.min(1440, Math.max(n + 5, event.end + (event.start === n ? n - p : 0))) }, set: {} })} />
              <TimeInput label={`${event.name} ends`} value={event.end} bad={event.end <= event.start} onChange={(end) => end > event.start && put({ event: { ...event, end }, set: {} }, "eend")} />
              <span />
              <button className="icon-btn" aria-label={`Remove ${event.name}`} onClick={() => put({ event: null, set: {} })}><Icon name="x" size={18} /></button>
            </li></ul>
          ) : <div><button className="btn small" onClick={() => { const b = Math.min(...s.bells.map((x) => x.slots[0].start)) + day.late; put({ event: { name: "Assembly", start: b, end: b + 60 }, set: {} }); }}><Icon name="plus" size={18} />Add an assembly or event</button></div>}
          {s.bells.map((b) => <Field key={b.id} group label={s.bells.length > 1 ? `Skip in ${b.name}` : "Skip"}><Chips label={`Periods to skip in ${b.name}`} options={b.slots.map((x) => [x.id, x.name])} on={day.skip} onChange={(next) => put({ skip: [...day.skip.filter((x) => !b.slots.some((y) => y.id === x)), ...next], set: {} })} /></Field>)}
        </section>
      )}
      {wrong.map((x) => <Bad key={x}>{x}</Bad>)}
      <div className="days-look">
        {s.bells.map((b) => {
          const slots = usual ? b.slots : squeeze(b, day).slots;
          return (
            <section key={b.id} className="card stack">
              <h3>{b.name}</h3>
              <ol className="day-list">
                {event && <li className="event"><span>{brief(event, clock24)}</span><b>{event.name}</b><span>{event.end - event.start} min</span></li>}
                {slots.map((x) => (
                  <li key={x.id}>
                    {hand && !usual ? <span className="pair"><TimeInput label={`${x.name} starts`} value={x.start} onChange={(n) => put({ set: { ...day.set, [x.id]: [n, Math.max(n + 5, x.end)] } }, x.id)} /><TimeInput label={`${x.name} ends`} value={x.end} onChange={(n) => n > x.start && put({ set: { ...day.set, [x.id]: [x.start, n] } }, x.id)} /></span> : <span>{brief(x, clock24)}</span>}
                    <b>{x.name}</b><span>{x.end - x.start} min</span>
                  </li>
                )).sort((a, z) => slots.find((x) => x.id === a.key)!.start - slots.find((x) => x.id === z.key)!.start)}
              </ol>
            </section>
          );
        })}
        {t && (
          <section className="card stack">
            <Field label="What one teacher gets in the link"><select value={t.id} onChange={(e) => setWho(e.target.value)}>{s.teachers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            <ol className="day-list">
              {teacherDay(world, t, busy).map((p, i) => <li key={i} className={p.kind === "class" ? "color" : ""} style={p.kind === "class" ? { background: paint({ name: p.name, what: "class" }) } : undefined}><span>{brief(p, clock24)}</span><b>{p.name}</b><span>{p.end - p.start} min</span></li>)}
            </ol>
            {!usual && <p className="dim">On the day, it's two taps for {t.name}: Change today, then {day.name}.</p>}
          </section>
        )}
      </div>
      {!usual && <div className="head-tools"><button className="btn small" aria-pressed={hand} onClick={() => setHand(!hand)}>{hand ? "Done with the times" : "Set times by hand"}</button>{Object.keys(day.set).length > 0 && <button className="btn small plain" onClick={() => { put({ set: {} }); setHand(false); }}>Work them out for me again</button>}</div>}
    </Page>
  );
}
const steps = (now: number) => [...new Set([0, 30, 45, 60, 90, 120, 150, 180, now])].sort((a, b) => a - b);
