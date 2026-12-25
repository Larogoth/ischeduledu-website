import { useEffect, useRef, useState } from "react";
import { decodeShare } from "../../../app/src/engine/share";
import { mainOf } from "../../../app/src/engine/duty";
import { formatDuration, formatRange } from "../../../app/src/engine/time";
import type { Schedule } from "../../../app/src/engine/types";
import { useData } from "../../../app/src/store";
import { Choice, Field, Icon, TimeInput, plural } from "../../../app/src/ui/bits";
import { Sheet, ask } from "../../../app/src/ui/dialogs";
import { gradeColor } from "../engine/days";
import { addBell, addGroup, moveGrade, patchBell, patchGrade, patchGroup, quickBells, removeBell, removeGrade, removeGroup, setCycle, setSlots } from "../engine/edit";
import { newGrade } from "../engine/read";
import { classSlots, groupsIn, lunchSlot, overlap, uid, type Bell, type Cycle, type Grade, type School, type Slot } from "../engine/types";
import { change, useSchool } from "../store";
import { Bad, Chips, Count, Page } from "../ui/frame";

const GRADES: [string, string][] = [["Pre-K", "Pre-K"], ["Kindergarten", "K"], ...["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"].map((x): [string, string] => [`${x} Grade`, x])];
const KINDS: [Slot["kind"], string][] = [["class", "Classes"], ["lunch", "Lunch for all"], ["fixed", "Set time"]];

/** Turns a day from iSchedulEDU into periods. */
function slotsFrom(x: Schedule): Slot[] {
  const out: Slot[] = [];
  for (const b of mainOf(x.blocks).sort((a, z) => a.start - z.start)) {
    if (out.some((o) => overlap(o, b))) continue;
    out.push({ id: uid(), name: b.name, start: b.start, end: b.end, kind: /lunch/i.test(b.name) ? "lunch" : /homeroom|recess|break|breakfast|pack|dismiss|arriv|advisory|announce/i.test(b.name) ? "fixed" : "class" });
  }
  return out;
}

function Quick({ bell, onClose }: { bell: Bell; onClose: () => void }) {
  const { schedules, settings } = useData();
  const [how, setHow] = useState<"numbers" | "mine">("numbers");
  const [o, setO] = useState({ start: bell.slots[0]?.start ?? 480, end: bell.slots[bell.slots.length - 1]?.end ?? 900, periods: 7, between: 3, homeroom: 10 });
  const [text, setText] = useState("");
  const [from, setFrom] = useState("");
  let slots: Slot[] = [], problem = "";
  if (how === "numbers") { slots = quickBells(o); if (!slots.length) problem = "That's too many periods for the time there is."; }
  else if (text.trim()) { try { slots = slotsFrom(decodeShare(text)); } catch (e) { problem = (e as Error).message; } }
  else { const x = schedules.find((y) => y.id === from); if (x) slots = slotsFrom(x); }
  const set = (p: Partial<typeof o>) => setO({ ...o, ...p });
  return (
    <Sheet title="Fill in the bells" wide onClose={onClose} foot={<button className="btn primary" disabled={!slots.length} onClick={() => { change((s) => setSlots(s, bell.id, slots), { say: "Changed the bells" }); onClose(); }}>Use these times</button>}>
      <Choice label="How" value={how} onChange={setHow} options={[["numbers", "From a few numbers"], ["mine", "From iSchedulEDU"]]} />
      <div className="split">
        <div className="stack">
          {how === "numbers" ? <>
            <div className="pair">
              <Field label="First bell"><TimeInput label="First bell" value={o.start} onChange={(start) => set({ start })} /></Field>
              <Field label="Last bell"><TimeInput label="Last bell" value={o.end} onChange={(end) => set({ end })} /></Field>
            </div>
            <div className="line"><span>Periods</span><Count label="Periods" value={o.periods} min={2} max={14} onChange={(periods) => set({ periods })} /></div>
            <div className="line"><span>Minutes between classes</span><Count label="Minutes between classes" value={o.between} max={15} onChange={(between) => set({ between })} /></div>
            <Field label="Homeroom"><select value={o.homeroom} onChange={(e) => set({ homeroom: +e.target.value })}>{[0, 5, 10, 15, 20, 25, 30].map((n) => <option key={n} value={n}>{n ? `${n} minutes` : "None"}</option>)}</select></Field>
            <p className="dim">Count the period each grade eats in as one of the periods.</p>
          </> : <>
            {schedules.length > 0 && <Field label="One on this device"><select value={from} onChange={(e) => { setFrom(e.target.value); setText(""); }}><option value="">Choose a schedule</option>{schedules.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>}
            <Field label={schedules.length ? "Or paste a link" : "Paste a link"} note="In iSchedulEDU, open a schedule, tap Share, then Copy link."><input value={text} placeholder="https://ischeduledu.app/import?…" onChange={(e) => setText(e.target.value)} /></Field>
          </>}
        </div>
        <div className="preview">
          <h3>What you'll get</h3>
          {problem && <Bad>{problem}</Bad>}
          {!slots.length && !problem && <p className="dim">Choose a schedule to see it here.</p>}
          <ol className="run">{slots.map((x) => <li key={x.id}><i className={`dot ${x.kind}`} /><b>{x.name}</b><span>{formatRange(x.start, x.end, settings.clock24)}</span></li>)}</ol>
        </div>
      </div>
    </Sheet>
  );
}

function BellCard({ s, b }: { s: School; b: Bell }) {
  const [quick, setQuick] = useState(false);
  const put = (slots: Slot[], key = "") => change((x) => setSlots(x, b.id, slots), { key });
  const slot = (id: string, p: Partial<Slot>, key = "") => put(b.slots.map((x) => (x.id === id ? { ...x, ...p } : x)), key && `${key}${id}`);
  const used = s.grades.filter((g) => g.bell === b.id);
  const wrong = b.slots.filter((x, i) => i > 0 && x.start < b.slots[i - 1].end);
  const add = () => {
    const last = b.slots[b.slots.length - 1], len = last ? Math.min(60, last.end - last.start) : 50, start = Math.min(1380, last ? last.end + 3 : 480);
    put([...b.slots, { id: uid(), name: `Period ${b.slots.filter((x) => x.kind === "class").length + 1}`, start, end: Math.min(1439, start + len), kind: "class" }]);
  };
  return (
    <section className="card stack">
      <div className="card-head">
        <input className="name-input" aria-label="Name of these bells" value={b.name} maxLength={40} onChange={(e) => change((x) => patchBell(x, b.id, { name: e.target.value }), { key: `bell${b.id}` })} />
        <button className="btn small" onClick={() => setQuick(true)}>Fill in for me</button>
        {s.bells.length > 1 && <button className="icon-btn" aria-label={`Remove ${b.name}`} onClick={async () => {
          if (used.length && !(await ask({ title: `Remove ${b.name}?`, body: `${plural(used.length, "grade")} will use the other bells. Classes stay in the same period where they can.`, yes: "Remove", danger: true }))) return;
          change((x) => removeBell(x, b.id), { say: `Removed ${b.name}` });
        }}><Icon name="trash" /></button>}
      </div>
      {used.length > 0 && s.bells.length > 1 && <p className="dim">Used by {used.map((g) => g.name).join(", ")}.</p>}
      <ul className="slots">
        {b.slots.map((x) => (
          <li key={x.id} className={x.kind}>
            <input aria-label="Name of the period" value={x.name} maxLength={40} onChange={(e) => slot(x.id, { name: e.target.value }, "slot")} />
            <TimeInput label={`${x.name} starts`} value={x.start} bad={x.end <= x.start} onChange={(start) => slot(x.id, { start, end: x.end <= start ? Math.min(1440, start + 5) : x.end }, "start")} />
            <TimeInput label={`${x.name} ends`} value={x.end} bad={x.end <= x.start} onChange={(end) => end > x.start && slot(x.id, { end }, "end")} />
            <select aria-label={`What ${x.name} is`} value={x.kind} onChange={(e) => slot(x.id, { kind: e.target.value as Slot["kind"] })}>{KINDS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <button className="icon-btn" aria-label={`Remove ${x.name}`} disabled={b.slots.length < 2} onClick={() => change((y) => setSlots(y, b.id, b.slots.filter((z) => z.id !== x.id)), { say: `Removed ${x.name}` })}><Icon name="x" size={18} /></button>
          </li>
        ))}
      </ul>
      {wrong.map((x) => <Bad key={x.id}>{x.name} starts before the one ahead of it ends.</Bad>)}
      <div><button className="btn small" onClick={add}><Icon name="plus" size={18} />Add a period</button></div>
      {quick && <Quick bell={b} onClose={() => setQuick(false)} />}
    </section>
  );
}

function GradeCard({ s, g }: { s: School; g: Grade }) {
  const groups = groupsIn(s, g.id);
  const bell = s.bells.find((b) => b.id === g.bell) ?? s.bells[0];
  const own = bell.slots.find((x) => x.kind === "lunch");
  const { clock24 } = useData().settings;
  const eats = lunchSlot(s, g);
  const others = s.grades.filter((x) => x.id !== g.id && eats && overlap(lunchSlot(s, x) ?? { start: 0, end: 0 }, eats));
  return (
    <section className="card stack grade-card" style={{ borderTopColor: gradeColor(s, g.id) }}>
      <div className="card-head">
        <input className="name-input" aria-label="Name of the grade" value={g.name} maxLength={40} onChange={(e) => change((x) => patchGrade(x, g.id, { name: e.target.value }), { key: `grade${g.id}` })} />
        <button className="icon-btn" aria-label={`Remove ${g.name}`} onClick={() => change((x) => removeGrade(x, g.id), { say: `Removed ${g.name}` })}><Icon name="trash" /></button>
      </div>
      <div className="line"><span>Classes</span><Count label={`Classes in ${g.name}`} value={groups.length} max={20} onChange={(n) => change((x) => (n > groups.length ? addGroup(x, g) : removeGroup(x, groups[groups.length - 1].id)))} /></div>
      <div className="names-row">{groups.map((x) => <input key={x.id} aria-label={`Name of class ${x.name}`} value={x.name} maxLength={40} onChange={(e) => change((y) => patchGroup(y, x.id, { name: e.target.value }), { key: `group${x.id}` })} />)}</div>
      {s.bells.length > 1 && <Field label="Bells"><select value={g.bell} onChange={(e) => change((x) => moveGrade(x, g.id, e.target.value))}>{s.bells.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
      {own ? <p className="dim">Lunch is {formatRange(own.start, own.end, clock24)}, set in the bells.</p> : (
        <Field label="Lunch" note={others.length ? `At the same time as ${others.map((x) => x.name).join(", ")}.` : undefined}>
          <select value={g.lunch ?? ""} onChange={(e) => {
            const lunch = e.target.value || null, was = s.lessons.filter((l) => l.slot === lunch && l.groups.some((x) => groups.some((y) => y.id === x))).length;
            change((x) => patchGrade(x, g.id, { lunch }), { say: was && lunch ? `${plural(was, "class", "classes")} ${was === 1 ? "is" : "are"} in that period now. See Schedule.` : "" });
          }}>
            <option value="">Choose a period</option>
            {bell.slots.filter((x) => x.kind === "class").map((x) => <option key={x.id} value={x.id}>{x.name}, {formatRange(x.start, x.end, clock24)}</option>)}
          </select>
        </Field>
      )}
      <p className="fine">{classSlots(s, g).length} periods a day for classes</p>
    </section>
  );
}

export function Day({ at }: { at?: string }) {
  const s = useSchool();
  const grades = useRef<HTMLHeadingElement>(null);
  const [name, setName] = useState("");
  useEffect(() => { if (at === "grades") grades.current?.scrollIntoView(); }, [at]);
  const here = GRADES.filter(([n]) => s.grades.some((g) => g.name === n)).map(([n]) => n);
  const day = s.bells[0]?.slots;
  const add = (n: string) => change((x) => {
    // Grades stay in order, whichever is added first.
    const g = newGrade(n, x.bells[0].id), i = GRADES.findIndex(([y]) => y === n);
    const next = [...x.grades, g].sort((a, b) => { const [p, q] = [a, b].map((y) => { const j = GRADES.findIndex(([z]) => z === y.name); return j < 0 ? 99 : j; }); return p - q; });
    return addGroup(addGroup({ ...x, grades: i < 0 ? [...x.grades, g] : next }, g), g);
  });
  return (
    <Page title="The day" about="The bells, the grades, and when each grade eats. Everything else is built around these.">
      <section className="card stack">
        <h2>Your school</h2>
        <div className="split">
          <Field label="Name"><input value={s.name} maxLength={60} placeholder="Maple Street School" onChange={(e) => change((x) => ({ ...x, name: e.target.value }), { key: "name" })} /></Field>
          <Field group label="Schedules change" note={s.cycle === "same" ? "Every class happens every day." : s.cycle === "week" ? "A class can be on some weekdays and not others, like art on Tuesdays." : "Days take turns: A, B, and then A again."}>
            <Choice<Cycle> label="Schedules change" value={s.cycle} onChange={(c) => change((x) => setCycle(x, c, 2), { say: s.lessons.length ? "Changed the days" : "" })} options={[["same", "Never"], ["week", "By weekday"], ["letters", "A/B days"]]} />
          </Field>
        </div>
        {s.cycle === "letters" && <div className="split">
          <div className="line"><span>Days before it starts over</span><Count label="Days before it starts over" value={s.days} min={2} max={8} onChange={(n) => change((x) => setCycle(x, "letters", n))} /></div>
          <div className="pair">
            <Field label="First A day"><input type="date" value={s.from} onChange={(e) => change((x) => ({ ...x, from: e.target.value }))} /></Field>
            <Field label="Last day of school"><input type="date" value={s.to} onChange={(e) => change((x) => ({ ...x, to: e.target.value }))} /></Field>
          </div>
        </div>}
      </section>
      <div className="section-head"><h2>Bells</h2>
        <button className="btn small" onClick={() => change((x) => addBell(x, x.bells[0], x.bells.length === 1 ? "Middle grades" : `Bells ${x.bells.length + 1}`).school)}><Icon name="plus" size={18} />Another set of bells</button>
        <a className="btn small" href="#/special"><Icon name="swap" size={18} />Delays and early release{s.specialDays.length ? ` (${s.specialDays.length})` : ""}</a>
      </div>
      <div className="two-up">{s.bells.map((b) => <BellCard key={b.id} s={s} b={b} />)}</div>
      <div className="section-head"><h2 ref={grades}>Grades</h2>{day?.length > 0 && s.grades.length > 0 && <span className="dim">{plural(s.groups.length, "class", "classes")} in all</span>}</div>
      <section className="card stack">
        <p>Tap the grades your school has.</p>
        <Chips label="Grades" options={GRADES} on={here} color={(n) => gradeColor(s, s.grades.find((g) => g.name === n)?.id)} onChange={(next) => {
          const more = next.find((n) => !here.includes(n)), less = here.find((n) => !next.includes(n));
          if (more) add(more);
          if (less) change((x) => removeGrade(x, x.grades.find((g) => g.name === less)!.id), { say: `Removed ${less}` });
        }} />
        <form className="paste" onSubmit={(e) => { e.preventDefault(); const n = name.trim(); if (n) { add(n); setName(""); } }}>
          <input aria-label="Another grade or group" value={name} maxLength={40} placeholder="Another one, like Transition" onChange={(e) => setName(e.target.value)} /><button className="btn" disabled={!name.trim()}>Add</button>
        </form>
      </section>
      <div className="three-up">{s.grades.map((g) => <GradeCard key={g.id} s={s} g={g} />)}</div>
      {s.grades.length > 1 && s.grades.some((g) => lunchSlot(s, g)) && <Lunches s={s} />}
    </Page>
  );
}

/** Who's in the cafeteria when. */
function Lunches({ s }: { s: School }) {
  const { clock24 } = useData().settings;
  const by = new Map<string, { start: number; end: number; grades: Grade[] }>();
  for (const g of s.grades) { const x = lunchSlot(s, g); if (x) { const k = `${x.start}-${x.end}`; by.set(k, { start: x.start, end: x.end, grades: [...(by.get(k)?.grades ?? []), g] }); } }
  const list = [...by.values()].sort((a, b) => a.start - b.start);
  const most = Math.max(...list.map((a) => list.filter((b) => overlap(a, b)).flatMap((b) => b.grades).reduce((n, g) => n + groupsIn(s, g.id).length, 0)));
  return (
    <section className="card stack">
      <h2>In the cafeteria</h2>
      <ul className="lunches">{list.map((x) => <li key={x.start + "-" + x.end}><b>{formatRange(x.start, x.end, clock24)}</b><span>{x.grades.map((g) => <i key={g.id} style={{ background: gradeColor(s, g.id) }}>{g.name}</i>)}</span><span className="dim">{formatDuration(x.end - x.start)}, {plural(x.grades.reduce((n, g) => n + groupsIn(s, g.id).length, 0), "class", "classes")}</span></li>)}</ul>
      <p className="dim">At the busiest time, {plural(most, "class", "classes")} {most === 1 ? "is" : "are"} there at once.</p>
    </section>
  );
}
