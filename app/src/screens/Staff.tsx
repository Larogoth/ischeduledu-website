import { useMemo, useState } from "react";
import { moveIn, schedulesFor, schoolOf, type Pack } from "../engine/staff";
import { formatRange } from "../engine/time";
import { replace } from "../router";
import { setDemo, updateWithUndo, useData, useDemo } from "../store";
import { Choice, Icon, Strip, Switch, hoursOf } from "../ui/bits";
import { CopyForHome } from "./CopyForHome";

const and = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);
const plain = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The link the office sends to everyone: pick your name, look it over, add it. */
export function Staff({ pack, first = -1, link, onClose }: { pack: Pack; /** Whose link it is, when it's one person's. */ first?: number; link?: string; onClose: () => void }) {
  const real = useData();
  const demo = useDemo();
  const { settings } = real;
  // Whoever is here already, from an earlier link.
  const copies = demo ? [] : real.schedules.filter((s) => s.from && schoolOf(s.from) === pack.school);
  const inUse = (id: string) => real.week.some((w) => w.plan === id) || (real.rotation.on && Object.values(real.rotation.plans).includes(id));
  const nameIn = (from: string) => from.slice(pack.school.length + 1);
  const current = nameIn((copies.find((s) => inUse(s.id)) ?? copies[0])?.from ?? "");
  const [who, setWho] = useState(() => (first >= 0 ? first : pack.people.length === 1 ? 0 : pack.people.findIndex((p) => p.name === current)));
  const [q, setQ] = useState("");
  const [day, setDay] = useState(0);
  const [wanted, setUse] = useState<boolean | null>(null);
  const person = pack.people[who];
  const all = useMemo(() => (person ? schedulesFor(pack, person) : []), [pack, person]);

  if (!person) {
    const list = pack.people.map((p, i) => ({ p, i })).filter(({ p }) => plain(p.name).includes(plain(q.trim()))).sort((a, b) => a.p.name.localeCompare(b.p.name));
    return (
      <main className="page narrow">
        <header className="page-head"><div><h1>Who are you?</h1><p>Pick your name to get your own day from {pack.school}.</p></div></header>
        {pack.people.length > 8 && <label className="search"><Icon name="search" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find your name" aria-label="Find your name" /></label>}
        <ul className="staff-names">
          {list.map(({ p, i }) => {
            const classes = [...new Set(p.plans.flatMap((x) => x.entries.filter((e) => e.what === "class").map((e) => e.name)))];
            return <li key={i}><button className="pick" onClick={() => { setWho(i); setDay(0); window.scrollTo(0, 0); }}><span><b>{p.name}</b><small>{classes.slice(0, 2).join(", ")}{classes.length > 2 && ` and ${classes.length - 2} more`}</small></span><Icon name="right" /></button></li>;
          })}
        </ul>
        {!list.length && <p className="empty">Nobody here is called "{q}". Try your last name, or ask the office to check that you're on the schedule.</p>}
        <button className="btn plain" onClick={onClose}>Not now</button>
      </main>
    );
  }

  const usual = all.filter((x) => !x.plan.kind), special = [...new Set(all.filter((x) => x.plan.kind).map((x) => x.plan.kind))];
  const shown = (usual[day] ?? all[0]).schedule;
  const mine = copies.filter((s) => nameIn(s.from!) === person.name);
  // A newer copy of what's already on the calendar always takes its place there.
  const newer = mine.some((s) => inUse(s.id));
  const use = newer || (wanted ?? (!current || current === person.name));
  const others = demo ? [] : real.schedules.filter((s) => inUse(s.id) && !mine.includes(s));
  const add = () => {
    if (demo) setDemo(false);
    updateWithUndo(newer ? "Your schedule is up to date" : "Added your schedule", (d) => moveIn(d, pack, person, use));
    replace(use ? "/today" : "/schedules");
  };
  return (
    <main className="page narrow">
      {pack.people.length > 1 && <button className="back linkish" onClick={() => setWho(-1)}><Icon name="left" size={18} />Not {person.name}?</button>}
      <header className="page-head"><div><h1>{person.name}</h1><p>{pack.school}, {hoursOf(shown, settings.clock24)}</p></div></header>
      {usual.length > 1 && (usual.length < 4 ? <Choice label="Day" value={day} onChange={setDay} options={usual.map((x, i) => [i, x.schedule.name])} />
        : <div className="chips" role="group" aria-label="Day">{usual.map((x, i) => <button key={i} className="chip" aria-pressed={i === day} onClick={() => setDay(i)}>{x.schedule.name}</button>)}</div>)}
      <Strip blocks={shown.blocks} />
      <ol className="run card">{shown.blocks.map((b) => <li key={b.id}><i className="dot" style={{ background: b.color }} /><b>{b.name}{b.duty === "me" && <small>Duty, just for you</small>}</b><span>{formatRange(b.start, b.end, settings.clock24)}</span></li>)}</ol>
      {special.length > 0 && <p className="dim">Also ready: {and(special)}. When it happens, tap Change today and pick it.</p>}
      {pack.cycle === "letters" && !(pack.from && pack.to) && use && <p className="note"><Icon name="warn" size={18} />This link doesn't say when school starts, so check your A and B days in Calendar.</p>}
      {newer
        ? <p className="note"><Icon name="swap" size={18} />This takes the place of the copy you have now, along with any changes you made to it.</p>
        : <section className="card"><Switch label="Use this for my school week" on={use} onChange={setUse}
            note={use && others.length ? `It takes the place of ${and(others.map((s) => s.name))} on your calendar. ${others.length > 1 ? "They stay" : "It stays"} in Schedules.` : use ? "Today shows it right away, with the countdown and bells." : "It's saved in Schedules and your calendar stays the way it is."} /></section>}
      <div className="head-tools">
        <button className="btn primary big" onClick={add}>{newer ? "Update my schedule" : "Add my schedule"}</button>
        <button className="btn big" onClick={onClose}>Not now</button>
      </div>
      <CopyForHome link={link} />
    </main>
  );
}
