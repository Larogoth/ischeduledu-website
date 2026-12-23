import { useState } from "react";
import { planFor, rotationLetters } from "../engine/resolve";
import { addDays, dateOf, formatRange, isWeekend, isoOf, longDate, weekday } from "../engine/time";
import { LETTERS, type Data, type ISODate } from "../engine/types";
import { go } from "../router";
import { update, updateWithUndo, useData } from "../store";
import { Choice, Field, Icon, SchedulePick, Switch, plural, useNow } from "../ui/bits";
import { Sheet } from "../ui/dialogs";
import { ChangeDay, plainDay } from "./ChangeDay";
import { whyThisPlan } from "./Today";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function DaySheet({ iso, onClose, onChange }: { iso: ISODate; onClose: () => void; onChange: () => void }) {
  const data = useData();
  const plan = planFor(data, iso);
  const [label, setLabel] = useState(data.daysOff[iso] ?? "");
  const [to, setTo] = useState(iso);
  const takeOff = () => {
    const last = to < iso ? iso : to;
    let n = 0;
    updateWithUndo(last === iso ? `${longDate(iso)} is off` : `Days off through ${longDate(last)}`, (d) => {
      let next: Data = d;
      for (let day = iso; day <= last && n < 120; day = addDays(day, 1), n++) {
        if (day !== iso && isWeekend(day)) continue;
        const p = plainDay(next, day);
        next = { ...next, ...p, daysOff: { ...p.daysOff, [day]: label.trim() } };
      }
      return next;
    });
    onClose();
  };
  return (
    <Sheet title={longDate(iso)} onClose={onClose} foot={<>
      <button className="btn" onClick={() => go(`/today/${iso}`)}>Open this day</button>
      {plan.off
        ? <button className="btn primary" onClick={() => { updateWithUndo(`${longDate(iso)} is a school day`, (d) => ({ daysOff: plainDay(d, iso).daysOff })); onClose(); }}>Make it a school day</button>
        : <button className="btn" onClick={onChange}><Icon name="swap" />Change this day</button>}
    </>}>
      <p className="lead">{plan.letter && <span className="letter" data-letter={plan.letter}>{plan.letter} day</span>}<b>{plan.title || "No schedule"}</b> {whyThisPlan(plan) && <span className="dim">{whyThisPlan(plan)}</span>}</p>
      {plan.blocks.length > 0 && (
        <ol className="run">
          {plan.blocks.map((b) => <li key={b.id}><i className="dot" style={{ background: b.color }} /><b>{b.name}</b><span>{formatRange(b.start, b.end, data.settings.clock24)}</span></li>)}
        </ol>
      )}
      {!plan.off && (
        <fieldset className="box">
          <legend>Day off or break</legend>
          <Field label="Name (optional)"><input value={label} maxLength={60} placeholder="Winter break" onChange={(e) => setLabel(e.target.value)} /></Field>
          <Field label="Last day off"><input type="date" value={to} min={iso} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
          <button className="btn" onClick={takeOff}>{to > iso ? "Mark these days off" : "Mark this day off"}</button>
        </fieldset>
      )}
    </Sheet>
  );
}

function WeekPlan() {
  const data = useData();
  const set = (i: number, patch: Partial<Data["week"][number]>) => update((d) => ({ week: d.week.map((w, j) => (j === i ? { ...w, ...patch } : w)) }));
  const pick = (i: number, plan: string | null) => {
    const old = data.schedules.find((s) => s.id === data.week[i].plan);
    if (!old) return set(i, { plan });
    updateWithUndo(plan ? `${DAYS[i]} no longer uses ${old.name}` : `Cleared ${DAYS[i]}`, (d) => ({ week: d.week.map((w, j) => (j === i ? { ...w, plan } : w)) }));
  };
  return (
    <section className="card">
      <h2>Every week</h2>
      <p className="dim">{data.rotation.on ? "Used when a rotating day has no schedule of its own." : "The schedule each weekday normally follows."}</p>
      <ul className="week-plan">
        {[1, 2, 3, 4, 5, 6, 0].map((i) => (
          <li key={i}>
            <b>{DAYS[i]}</b>
            <SchedulePick label={`${DAYS[i]} schedule`} none="None" value={data.week[i].plan} onChange={(id) => pick(i, id)} />
            <button className="icon-btn" role="switch" aria-checked={data.week[i].alerts} aria-label={`Bells on ${DAYS[i]}`} title={data.week[i].alerts ? "Bells on" : "Bells off"} onClick={() => set(i, { alerts: !data.week[i].alerts })}>
              <Icon name={data.week[i].alerts ? "bell" : "bellOff"} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RotationPlan() {
  const data = useData();
  const r = data.rotation;
  const set = (patch: Partial<typeof r>) => update((d) => ({ rotation: { ...d.rotation, ...patch } }));
  const count = rotationLetters(r, data.daysOff).size;
  return (
    <section className="card">
      <Switch label="Rotating days" note="For A/B days and longer cycles." on={r.on} onChange={(on) => set({ on })} />
      {r.on && (
        <div className="stack">
          <Field label="Cycle">
            <select value={r.days} onChange={(e) => set({ days: +e.target.value })}>
              {LETTERS.slice(1).map((_, i) => <option key={i} value={i + 2}>{LETTERS.slice(0, i + 2).join(" / ")}</option>)}
            </select>
          </Field>
          <div className="pair">
            <Field label="First day"><input type="date" value={r.start} onChange={(e) => e.target.value && set({ start: e.target.value })} /></Field>
            <Field label="Last day"><input type="date" value={r.end} onChange={(e) => e.target.value && set({ end: e.target.value })} /></Field>
          </div>
          {r.end < r.start ? <p className="note bad"><Icon name="warn" size={18} />The last day is before the first day.</p> : <p className="dim">{plural(count, "school day")} in the rotation.</p>}
          <Field group label="After a day off">
            <Choice label="After a day off" value={r.dayOff} onChange={(dayOff) => set({ dayOff })} options={[["shift", "Pick up where we left off"], ["hold", "Skip that letter"]]} />
          </Field>
          <ul className="week-plan">
            {LETTERS.slice(0, r.days).map((l) => (
              <li key={l}>
                <span className="letter" data-letter={l}>{l} day</span>
                <SchedulePick label={`${l} day schedule`} none="Same as the weekday" value={r.plans[l] ?? null} onChange={(id) => set({ plans: { ...r.plans, [l]: id } })} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function Calendar() {
  const data = useData();
  const today = isoOf(useNow());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [open, setOpen] = useState<ISODate | null>(null);
  const [changing, setChanging] = useState<ISODate | null>(null);
  const letters = rotationLetters(data.rotation, data.daysOff);
  const first = `${month}-01`;
  const move = (n: number) => { const d = dateOf(first); d.setMonth(d.getMonth() + n); setMonth(isoOf(d).slice(0, 7)); };
  const cells: ISODate[] = [];
  for (let d = addDays(first, -weekday(first)); d.slice(0, 7) <= month || weekday(d) !== 0; d = addDays(d, 1)) cells.push(d);

  return (
    <main className="page">
      <header className="page-head">
        <h1>{dateOf(first).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h1>
        <div className="head-tools">
          {month !== today.slice(0, 7) && <button className="btn small" onClick={() => setMonth(today.slice(0, 7))}>Go to today</button>}
          <div className="stepper">
            <button className="icon-btn" aria-label="Month before" onClick={() => move(-1)}><Icon name="left" /></button>
            <button className="icon-btn" aria-label="Month after" onClick={() => move(1)}><Icon name="right" /></button>
          </div>
        </div>
      </header>
      <div className="cal-grid">
        <div>
          <div className="month card flush">
            {DAYS.map((d) => <span key={d} className="dow"><abbr title={d}>{d.slice(0, 3)}</abbr></span>)}
            {cells.map((iso) => {
              if (iso.slice(0, 7) !== month) return <span key={iso} className="cell blank" />;
              const p = planFor(data, iso, letters);
              const special = p.source === "change" || p.source === "swap";
              return (
                <button key={iso} className={`cell${iso === today ? " today" : ""}${iso < today ? " gone" : ""}${p.off ? " off" : ""}${!p.blocks.length && !p.off ? " none" : ""}`}
                  onClick={() => setOpen(iso)}
                  aria-label={`${longDate(iso)}. ${p.letter ? `${p.letter} day. ` : ""}${p.title || "No schedule"}${special ? ", changed for this day" : ""}`}>
                  <span className="num">{+iso.slice(8)}</span>
                  {p.letter && <span className="letter" data-letter={p.letter}>{p.letter}</span>}
                  {special && <span className="mark" title="Changed for this day"><Icon name="swap" size={14} /></span>}
                  <span className="plan">{p.title}</span>
                </button>
              );
            })}
          </div>
          <div className="legend">
            {data.rotation.on && LETTERS.slice(0, data.rotation.days).map((l) => (
              <span key={l}><span className="letter" data-letter={l}>{l}</span>{data.schedules.find((s) => s.id === data.rotation.plans[l])?.name ?? "Weekday schedule"}</span>
            ))}
            <span><i className="hatch" />Day off</span>
            <span><Icon name="swap" size={16} />Changed</span>
          </div>
        </div>
        <div className="stack">
          {!data.schedules.length && <p className="note"><Icon name="warn" size={18} /><span>Make a schedule first, then choose its days here. <a href="#/new">New schedule</a></span></p>}
          <WeekPlan />
          <RotationPlan />
        </div>
      </div>
      {open && <DaySheet iso={open} onClose={() => setOpen(null)} onChange={() => { setChanging(open); setOpen(null); }} />}
      {changing && <ChangeDay iso={changing} onClose={() => setChanging(null)} />}
    </main>
  );
}
