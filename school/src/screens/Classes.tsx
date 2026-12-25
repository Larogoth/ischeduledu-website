import { useMemo, useState } from "react";
import { formatRange } from "../../../app/src/engine/time";
import { useData } from "../../../app/src/store";
import { Choice, Field, Icon, Switch, plural } from "../../../app/src/ui/bits";
import { fill } from "../engine/advice";
import { gradeColor } from "../engine/days";
import { copyNeeds, patchGrade, patchNeed, patchSubject, removeSubject, subjectNamed } from "../engine/edit";
import { shortages } from "../engine/solve";
import { classSlots, groupsIn, specialsOf, uid, type Grade, type Need, type School } from "../engine/types";
import { change, useSchool } from "../store";
import { Bad, Chips, Count, Good, Page } from "../ui/frame";

const COMMON = ["Reading", "Math", "Science", "Social Studies", "Writing", "Small Groups"];
const SPECIALS = ["Art", "Music", "PE", "Library", "STEM", "Technology", "Health", "Spanish", "Guidance"];

/** A box to type a new name in, for anything the buttons don't cover. */
function AddNamed({ label, placeholder, onAdd }: { label: string; placeholder: string; onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <form className="paste" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onAdd(name.trim()); setName(""); } }}>
      <input aria-label={label} value={name} maxLength={40} placeholder={placeholder} onChange={(e) => setName(e.target.value)} /><button className="btn" disabled={!name.trim()}>Add</button>
    </form>
  );
}

/** How full a grade's day is, in words a person can act on. */
function Meter({ s, g }: { s: School; g: Grade }) {
  const { open, used, classes } = fill(s, g);
  const uneven = new Set(classes.map((c) => c.used)).size > 1;
  const say = (n: number) => `${plural(n, "period")}${s.cycle === "same" ? " a day" : s.cycle === "week" ? " a week" : " in the cycle"}`;
  const over = used - open;
  return (
    <div className={`meter${over > 0 ? " over" : ""}`}>
      <div><b>{used} of {say(open)} filled</b><span>{over > 0 ? `${over} too many` : over ? `${-over} left` : "Just right"}</span></div>
      <p role="img" aria-label={`${used} of ${open}`}><i style={{ width: `${Math.min(100, (used / Math.max(1, open)) * 100)}%` }} /></p>
      {uneven && <small>Not the same for every class: {classes.map((c) => `${s.groups.find((x) => x.id === c.group)?.name} has ${c.used}`).join(", ")}.</small>}
    </div>
  );
}

function NeedRow({ s, g, n }: { s: School; g: Grade; n: Need }) {
  const [only, setOnly] = useState(n.only.length > 0);
  const name = s.subjects.find((x) => x.id === n.subject)?.name ?? "";
  const groups = groupsIn(s, g.id);
  const put = (p: Partial<Need>) => change((x) => patchNeed(x, g.id, n.id, p));
  return (
    <li>
      <b>{name}</b>
      {s.days > 1 ? <span className="line"><span className="dim">Days</span><Count label={`Days of ${name}`} value={n.days} min={1} max={s.days} onChange={(days) => put({ days })} /></span> : <span className="dim">Every day</span>}
      <Choice label={`How long ${name} is`} value={Math.min(n.len, 3)} onChange={(len) => put({ len })} options={[[1, "1 period"], [2, "Double"], ...(n.len > 2 ? [[3, "Triple"] as [number, string]] : [])]} />
      <span className="row-end">
        {groups.length > 1 && <button className="btn small" aria-expanded={only} onClick={() => { setOnly(!only); if (only && n.only.length) put({ only: [] }); }}>{only ? "All classes" : "Only some"}</button>}
        <button className="icon-btn" aria-label={`Remove ${name}`} onClick={() => change((x) => patchGrade(x, g.id, { needs: g.needs.filter((y) => y !== n) }), { say: `Removed ${name} from ${g.name}` })}><Icon name="x" size={18} /></button>
      </span>
      {only && <Chips label={`Classes that take ${name}`} options={groups.map((x) => [x.id, x.name])} on={n.only.length ? n.only : groups.map((x) => x.id)} onChange={(next) => next.length && put({ only: next.length === groups.length ? [] : next })} />}
    </li>
  );
}

function GradeNeeds({ s, g }: { s: School; g: Grade }) {
  const { clock24 } = useData().settings;
  const [copying, setCopying] = useState(false);
  const [to, setTo] = useState<string[]>([]);
  const slots = classSlots(s, g), sp = g.specials, groups = groupsIn(s, g.id);
  const patch = (p: Partial<Grade["specials"]>) => change((x) => patchGrade(x, g.id, { specials: { ...sp, ...p } }));
  const have = new Set(g.needs.map((n) => s.subjects.find((x) => x.id === n.subject)?.name));
  const core = [...new Set([...s.subjects.filter((x) => !x.special).map((x) => x.name), ...COMMON])].filter((n) => !have.has(n));
  const add = (name: string) => change((x) => { const { school, id } = subjectNamed(x, name); return patchGrade(school, g.id, { needs: [...school.grades.find((y) => y.id === g.id)!.needs, { id: uid(), subject: id, days: school.days, len: 1, only: [] }] }); });
  const all = s.subjects.filter((x) => x.special);
  return (
    <section className="card stack grade-card" style={{ borderTopColor: gradeColor(s, g.id) }}>
      <div className="card-head"><h2>{g.name}</h2><span className="dim">{groups.map((x) => x.name).join(", ") || "No classes yet"}</span></div>
      <Meter s={s} g={g} />
      <div className="sub stack">
        <h3>Specials</h3>
        {!all.length ? <p className="dim">List your school's specials at the top of the page first.</p> : <>
          <div className="line"><span>Periods a day</span><Count label={`Specials a day in ${g.name}`} value={sp.slots.length} max={3} onChange={(n) => patch({ slots: n > sp.slots.length ? [...sp.slots, null] : sp.slots.slice(0, n) })} /></div>
          {sp.slots.map((x, i) => (
            <Field key={i} label={sp.slots.length > 1 ? `When, ${["first", "second", "third"][i]}` : "When"}>
              <select value={x ?? ""} onChange={(e) => patch({ slots: sp.slots.map((y, j) => (j === i ? e.target.value || null : y)) })}>
                <option value="">Let the maker choose</option>
                {slots.map((y) => <option key={y.id} value={y.id} disabled={sp.slots.some((z, j) => j !== i && z === y.id)}>{y.name}, {formatRange(y.start, y.end, clock24)}</option>)}
              </select>
            </Field>
          ))}
          {sp.slots.length > 0 && <>
            <Switch label="The whole grade goes at once" note={sp.together ? "Its teachers share planning." : "Each class goes at a different time."} on={sp.together} onChange={(together) => patch({ together })} />
            {all.length > 1 && <Field group label="They take turns in"><Chips label={`Specials for ${g.name}`} options={all.map((x) => [x.id, x.name])} on={specialsOf(s, g).map((x) => x.id)} onChange={(next) => next.length && patch({ from: next.length === all.length ? [] : next })} /></Field>}
          </>}
        </>}
      </div>
      <div className="sub stack">
        <h3>Subjects</h3>
        {g.needs.length > 0 && <ul className="needs">{g.needs.map((n) => <NeedRow key={n.id} s={s} g={g} n={n} />)}</ul>}
        <div className="chips">{core.slice(0, 12).map((n) => <button key={n} className="chip" onClick={() => add(n)}><Icon name="plus" size={16} />{n}</button>)}</div>
        <AddNamed label={`Another subject for ${g.name}`} placeholder="Another subject" onAdd={add} />
      </div>
      {s.grades.length > 1 && (g.needs.length > 0 || sp.slots.length > 0) && (copying ? (
        <div className="sub stack">
          <h3>Copy {g.name}'s subjects to</h3>
          <Chips label="Copy to" options={s.grades.filter((x) => x.id !== g.id).map((x) => [x.id, x.name])} on={to} onChange={setTo} />
          <div className="head-tools"><button className="btn small primary" disabled={!to.length} onClick={() => { change((x) => copyNeeds(x, g, to), { say: `Copied to ${plural(to.length, "grade")}` }); setCopying(false); setTo([]); }}>Copy</button><button className="btn small" onClick={() => setCopying(false)}>Cancel</button></div>
          <p className="dim">This replaces what those grades have now.</p>
        </div>
      ) : <div><button className="btn small" onClick={() => setCopying(true)}><Icon name="copy" size={18} />Copy to other grades</button></div>)}
    </section>
  );
}

export function Classes() {
  const s = useSchool();
  const { specials } = useMemo(() => shortages(s), [s]);
  const mine = s.subjects.filter((x) => x.special);
  const add = (name: string) => change((x) => { const { school, id } = subjectNamed(x, name, true); return patchSubject(school, id, { special: true }); });
  return (
    <Page title="Classes" about="What each grade takes. Fill each grade's periods, and the maker finds a time for every one.">
      {!s.grades.length ? <p className="empty">Add your grades first.<a className="btn primary" href="#/day/grades">Add grades</a></p> : <>
        <section className="card stack">
          <h2>Your specials</h2>
          <p>Art, music, PE and anything else classes go to while their teacher plans.</p>
          {mine.length > 0 && <ul className="needs specials">{mine.map((x) => (
            <li key={x.id}>
              <input aria-label="Name of the special" value={x.name} maxLength={40} onChange={(e) => change((y) => patchSubject(y, x.id, { name: e.target.value }), { key: `sub${x.id}` })} />
              <span className="line"><span className="dim">Classes one teacher takes at once</span><Count label={`Classes at once in ${x.name}`} value={x.atOnce} min={1} max={6} onChange={(atOnce) => change((y) => patchSubject(y, x.id, { atOnce }))} /></span>
              <button className="icon-btn" aria-label={`Remove ${x.name}`} onClick={() => change((y) => removeSubject(y, x.id), { say: `Removed ${x.name}` })}><Icon name="x" size={18} /></button>
            </li>
          ))}</ul>}
          <div className="chips">{SPECIALS.filter((n) => !s.subjects.some((x) => x.name.toLowerCase() === n.toLowerCase())).map((n) => <button key={n} className="chip" onClick={() => add(n)}><Icon name="plus" size={16} />{n}</button>)}</div>
          <AddNamed label="Another special" placeholder="Another special" onAdd={add} />
          {s.teachers.length > 0 && specials.map((x) => <Bad key={x.grade}>{s.grades.find((g) => g.id === x.grade)?.name} sends {plural(x.classes, "class", "classes")} to specials at once, but there {x.places === 1 ? "is a place" : "are places"} for {x.places}. Add a specials teacher, or turn off "The whole grade goes at once."</Bad>)}
          {s.teachers.length > 0 && mine.length > 0 && !specials.length && s.grades.some((g) => g.specials.slots.length) && <Good>There are enough specials teachers for the classes going at once.</Good>}
        </section>
        <div className="three-up wide">{s.grades.map((g) => <GradeNeeds key={g.id} s={s} g={g} />)}</div>
      </>}
    </Page>
  );
}
