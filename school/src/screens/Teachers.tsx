import { useMemo, useRef, useState } from "react";
import { formatRange } from "../../../app/src/engine/time";
import { useData } from "../../../app/src/store";
import { Field, Icon, plural } from "../../../app/src/ui/bits";
import { Sheet } from "../../../app/src/ui/dialogs";
import { gradeColor } from "../engine/days";
import { patchTeacher, removeTeacher, subjectNamed } from "../engine/edit";
import { addPeople, gradeWord, readPeople } from "../engine/people";
import { newTeacher } from "../engine/read";
import { shortages } from "../engine/solve";
import { count, dayNames, overlap, shortDays, type School, type Teacher } from "../engine/types";
import { change, useSchool } from "../store";
import { Bad, Chips, Count, Good, Page } from "../ui/frame";

const list = (x: string[]) => (x.length < 3 ? x.join(" and ") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);

/** One person, all of it. */
function Edit({ s, t, onClose }: { s: School; t: Teacher; onClose: () => void }) {
  const { clock24 } = useData().settings;
  const [another, setAnother] = useState("");
  const [part, setPart] = useState(t.away.length > 0);
  const put = (p: Partial<Teacher>, key = "") => change((x) => patchTeacher(x, t.id, p), { key: key && key + t.id });
  const bells = t.grades.length ? s.bells.filter((b) => s.grades.some((g) => t.grades.includes(g.id) && g.bell === b.id)) : s.bells;
  const [bell, setBell] = useState("");
  const b = bells.find((x) => x.id === bell) ?? bells[0] ?? s.bells[0];
  const days = shortDays(s);
  const isOut = (slot: string, d: number) => t.away.includes(slot) || t.away.includes(`${slot}@${d}`);
  /** Two sets of bells share the clock, so being out counts in both. */
  const setOut = (picked: [string, number][], out: boolean) => {
    const all = s.bells.flatMap((x) => x.slots);
    const keys = new Set(t.away.flatMap((a) => (a.includes("@") ? [a] : days.map((_, d) => `${a}@${d}`))));
    for (const [slot, d] of picked) {
      const here = all.find((x) => x.id === slot)!;
      for (const x of all) if (x.id === slot || (!b.slots.includes(x) && overlap(x, here))) { if (out) keys.add(`${x.id}@${d}`); else keys.delete(`${x.id}@${d}`); }
    }
    put({ away: all.flatMap((x) => { const mine = days.map((_, d) => `${x.id}@${d}`).filter((k) => keys.has(k)); return mine.length === days.length ? [x.id] : mine; }) });
  };
  const teach = s.groups.filter((g) => !t.grades.length || t.grades.includes(g.grade));
  return (
    <Sheet title={t.name.trim() || "New teacher"} wide onClose={onClose} foot={<>
      <button className="btn plain warn" onClick={() => { onClose(); change((x) => removeTeacher(x, t.id), { say: `Removed ${t.name || "teacher"}` }); }}>Remove</button>
      <button className="btn primary" onClick={onClose}>Done</button>
    </>}>
      <div className="split">
        <Field label="Name"><input value={t.name} maxLength={60} placeholder="Last name" autoFocus={!t.name} onChange={(e) => put({ name: e.target.value }, "name")} /></Field>
        <Field label="Room"><input value={t.room} maxLength={30} placeholder="204 or Gym" onChange={(e) => put({ room: e.target.value }, "room")} /></Field>
      </div>
      <Field group label="Can teach">
        <Chips label="Subjects" options={s.subjects.map((x) => [x.id, x.name])} on={t.subjects} onChange={(subjects) => put({ subjects })} />
        <form className="paste" onSubmit={(e) => { e.preventDefault(); const n = another.trim(); if (n) { change((x) => { const r = subjectNamed(x, n); return patchTeacher(r.school, t.id, { subjects: [...t.subjects, r.id] }); }); setAnother(""); } }}>
          <input aria-label="Another subject" value={another} maxLength={40} placeholder="Another subject" onChange={(e) => setAnother(e.target.value)} /><button className="btn" disabled={!another.trim()}>Add</button>
        </form>
      </Field>
      <Field group label="In these grades" note={t.grades.length ? "Pick every grade they could take, not only the one they have now." : "No grade picked means any grade, which is right for most specials teachers."}>
        <Chips label="Grades" options={s.grades.map((g) => [g.id, gradeWord(s, g.id)])} on={t.grades} color={(g) => gradeColor(s, g)} onChange={(grades) => put({ grades, own: t.own && grades.length && !grades.includes(s.groups.find((g) => g.id === t.own)?.grade ?? "") ? null : t.own })} />
      </Field>
      <div className="split">
        <Field label="Own class" note="They teach it everything they can."><select value={t.own ?? ""} onChange={(e) => { const own = e.target.value || null, g = s.groups.find((x) => x.id === own)?.grade; put({ own, grades: g && t.grades.length && !t.grades.includes(g) ? [...t.grades, g] : t.grades }); }}><option value="">None</option>{teach.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
        <Field label="Lunch"><select value={t.lunch ?? ""} onChange={(e) => put({ lunch: e.target.value || null })}><option value="">With their grades</option>{s.bells.flatMap((x) => x.slots.filter((y) => y.kind !== "fixed").map((y) => <option key={y.id} value={y.id}>{s.bells.length > 1 ? `${x.name}, ` : ""}{y.name}, {formatRange(y.start, y.end, clock24)}</option>))}</select></Field>
      </div>
      <div className="line"><span><b>Planning periods a day</b></span><Count label="Planning periods a day" value={t.planning} max={3} onChange={(planning) => put({ planning })} /></div>
      <Field group label="Co-teaches" note="They're put in these classes with the main teacher.">
        {t.helps.map((h, i) => <div className="help-row" key={`${h.group}${h.subject}`}><b>{s.groups.find((g) => g.id === h.group)?.name} {s.subjects.find((x) => x.id === h.subject)?.name}</b><button className="icon-btn" aria-label="Remove" onClick={() => put({ helps: t.helps.filter((_, j) => j !== i) })}><Icon name="x" size={18} /></button></div>)}
        <AddHelp s={s} t={t} onAdd={(h) => put({ helps: [...t.helps, h] })} />
      </Field>
      {!part ? <div><button className="btn small" onClick={() => setPart(true)}>Part-time or shared with another school?</button></div> : (
        <Field group label="Not at school" note="Tap when they're out. Tap a day or a period for the whole row.">
          {bells.length > 1 && <select aria-label="Bells" value={b.id} onChange={(e) => setBell(e.target.value)}>{bells.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
          <div className="scroll-x"><table className="away">
            {s.days > 1 && <thead><tr><td />{days.map((d, i) => { const all = b.slots.every((x) => isOut(x.id, i)); return <th key={d}><button aria-pressed={all} aria-label={`Out all ${dayNames(s)[i]}`} onClick={() => setOut(b.slots.map((x) => [x.id, i]), !all)}>{d}</button></th>; })}</tr></thead>}
            <tbody>{b.slots.map((x) => { const all = days.every((_, i) => isOut(x.id, i)); return (
              <tr key={x.id}><th scope="row"><button aria-pressed={all} aria-label={`Out for ${x.name}${s.days > 1 ? " every day" : ""}`} onClick={() => setOut(days.map((_, i) => [x.id, i]), !all)}>{x.name}</button></th>
                {days.map((d, i) => <td key={i}><button className={isOut(x.id, i) ? "out" : ""} aria-pressed={isOut(x.id, i)} aria-label={`${x.name}${d ? ` ${dayNames(s)[i]}` : ""}`} onClick={() => setOut([[x.id, i]], !isOut(x.id, i))}>{isOut(x.id, i) ? "Out" : "Here"}</button></td>)}</tr>
            ); })}</tbody>
          </table></div>
        </Field>
      )}
    </Sheet>
  );
}
function AddHelp({ s, t, onAdd }: { s: School; t: Teacher; onAdd: (h: { group: string; subject: string }) => void }) {
  const [group, setGroup] = useState("");
  const grade = s.grades.find((g) => g.id === s.groups.find((x) => x.id === group)?.grade);
  const subjects = s.subjects.filter((x) => !x.special && (!grade || !grade.needs.length || grade.needs.some((n) => n.subject === x.id)) && !t.helps.some((h) => h.group === group && h.subject === x.id));
  return (
    <div className="pair">
      <select aria-label="Class to co-teach" value={group} onChange={(e) => setGroup(e.target.value)}><option value="">Add a class</option>{s.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      <select aria-label="Subject to co-teach" disabled={!group} value="" onChange={(e) => { if (e.target.value) { onAdd({ group, subject: e.target.value }); setGroup(""); } }}><option value="">Subject</option>{subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
    </div>
  );
}

function PasteList({ s, onClose }: { s: School; onClose: () => void }) {
  const [text, setText] = useState("");
  const lines = useMemo(() => readPeople(s, text), [s, text]);
  return (
    <Sheet title="Paste a staff list" wide onClose={onClose} foot={<button className="btn primary" disabled={!lines.length} onClick={() => { change((x) => addPeople(x, lines), { say: `Added ${plural(lines.length, "teacher")}` }); onClose(); }}>{lines.length ? `Add ${plural(lines.length, "teacher")}` : "Add"}</button>}>
      <p>One person to a line, or copied from a spreadsheet. Put their subjects, grades, class and room after the name if you have them.</p>
      <div className="split">
        <textarea aria-label="Staff list" value={text} rows={9} spellCheck={false} placeholder={"Ortiz, Math, 5th and 6th, Room 205\nAdams, KA, Room 101\nVance, Art"} onChange={(e) => setText(e.target.value)} />
        <ul className="people-look">{lines.map((x, i) => <li key={i}><b>{x.name}</b><span>{[x.own && `${s.groups.find((g) => g.id === x.own)?.name}'s teacher`, x.subjects.map((y) => y.name).join(", "), x.grades.map((g) => gradeWord(s, g)).join(", "), x.room && `Room ${x.room}`].filter(Boolean).join(", ") || "Name only"}</span></li>)}</ul>
      </div>
      {!s.grades.length && <p className="note"><Icon name="warn" size={18} />Add your grades first, and it can read those too.</p>}
    </Sheet>
  );
}

/** Whether there are enough people, checked before anything is built. */
export function Staffing({ s, onOpen }: { s: School; onOpen?: (id: string) => void }) {
  const { short, specials, load } = useMemo(() => shortages(s), [s]);
  const name = (id: string) => s.teachers.find((t) => t.id === id)?.name;
  const want = new Map<string, number>();
  for (const g of s.grades) for (const n of g.needs) want.set(n.subject, (want.get(n.subject) ?? 0) + (n.only.length || s.groups.filter((x) => x.grade === g.id).length));
  const missing = (id: string) => short.filter((x) => x.subject === id).reduce((n, x) => n + x.classes, 0);
  if (!want.size) return <p className="dim">Once your grades have subjects, this shows whether you have enough teachers.</p>;
  return (
    <div className="stack">
      {[...want].map(([id, n]) => {
        const m = missing(id), at = short.filter((x) => x.subject === id);
        return (
          <div key={id} className={`meter${m ? " over" : ""}`}>
            <div><b>{s.subjects.find((x) => x.id === id)?.name}</b><span>{m ? `${m} short in ${list(at.map((x) => gradeWord(s, x.grade)))}` : `${n} of ${n} covered`}</span></div>
            <p role="img" aria-label={`${n - m} of ${n}`}><i style={{ width: `${((n - m) / n) * 100}%` }} /></p>
            {at.map((x) => {
              const g = gradeWord(s, x.grade);
              const help = [["grade", `could, if ${g} were added`], ["subject", `${x.could.filter((c) => c.needs === "subject").length === 1 ? "has" : "have"} time in ${g} but not this subject`]] as const;
              return help.map(([needs, say]) => { const who = x.could.filter((c) => c.needs === needs).slice(0, 3); return who.length > 0 && <small key={x.grade + needs}>{who.map((c, i) => <span key={c.teacher}>{i > 0 && (i === who.length - 1 ? " and " : ", ")}{onOpen ? <button className="linkish" onClick={() => onOpen(c.teacher)}>{name(c.teacher)}</button> : name(c.teacher)}</span>)} {say}.</small>; });
            })}
          </div>
        );
      })}
      {specials.map((x) => <Bad key={x.grade}>{s.grades.find((g) => g.id === x.grade)?.name} sends {plural(x.classes, "class", "classes")} to specials at once, with places for {x.places}.</Bad>)}
      {!short.length && !specials.length && s.teachers.length > 0 && <Good>You have enough teachers. {(() => { const free = s.teachers.filter((t) => t.subjects.length && !(load.get(t.id) ?? 0)); return free.length ? `Nothing is needed yet from ${list(free.slice(0, 4).map((t) => t.name))}${free.length > 4 ? ` and ${free.length - 4} more` : ""}.` : ""; })()}</Good>}
    </div>
  );
}

export function Teachers() {
  const s = useSchool();
  const [edit, setEdit] = useState("");
  const [paste, setPaste] = useState(false);
  const [find, setFind] = useState("");
  const { load, room } = useMemo(() => shortages(s), [s]);
  const shown = s.teachers.filter((t) => `${t.name} ${t.room} ${t.subjects.map((x) => s.subjects.find((y) => y.id === x)?.name).join(" ")} ${t.grades.map((g) => gradeWord(s, g)).join(" ")}`.toLowerCase().includes(find.trim().toLowerCase()));
  const t = s.teachers.find((x) => x.id === edit);
  const fresh = useRef("");
  const add = () => { const x = newTeacher(""); fresh.current = x.id; change((y) => ({ ...y, teachers: [...y.teachers, x] })); setEdit(x.id); };
  const close = () => {
    setEdit("");
    // One opened by mistake and left empty isn't kept.
    if (t && !t.name.trim() && fresh.current === t.id && !t.subjects.length && !t.grades.length) change((x) => removeTeacher(x, t.id));
    else if (t && !t.name.trim()) change((x) => patchTeacher(x, t.id, { name: "New teacher" }));
  };
  const about = (x: Teacher) => {
    const mine = s.lessons.filter((l) => l.slot && l.teachers.includes(x.id)).reduce((n, l) => n + count(l.days) * l.len, 0);
    const need = load.get(x.id) ?? 0, most = room.get(x.id) ?? 0, per = s.cycle === "same" ? "a day" : s.cycle === "week" ? "a week" : "in the cycle";
    if (mine) return `${plural(mine, "period")} ${per}`;
    return x.subjects.length && need ? `about ${Math.round(need)} of ${most} periods ${per}` : "";
  };
  return (
    <Page title="Teachers" about="Everyone, with the subjects and grades they can teach. More than one is fine, and gives the maker more to work with."
      tools={<><button className="btn" onClick={() => setPaste(true)}><Icon name="copy" />Paste a list</button><button className="btn primary" onClick={add}><Icon name="plus" />Add a teacher</button></>}>
      <div className="two-one">
        <section className="stack">
          {s.teachers.length > 8 && <label className="search"><Icon name="search" /><input type="search" value={find} placeholder="Find a teacher" aria-label="Find a teacher" onChange={(e) => setFind(e.target.value)} /></label>}
          {!s.teachers.length ? <p className="empty">Nobody here yet. Add teachers one by one, or paste a list.</p> : (
            <ul className="people card flush">{shown.map((x) => (
              <li key={x.id}><button onClick={() => setEdit(x.id)}>
                <b>{x.name}</b>
                <span className="grades">{x.grades.length ? x.grades.map((g) => <i key={g} style={{ background: gradeColor(s, g) }}>{gradeWord(s, g)}</i>) : <i className="any">Any grade</i>}</span>
                <span>{[x.own && `${s.groups.find((g) => g.id === x.own)?.name}'s teacher`, x.subjects.length > 3 ? `${x.subjects.length} subjects` : x.subjects.map((y) => s.subjects.find((z) => z.id === y)?.name).join(", ") || (x.helps.length ? `Co-teaches ${plural(x.helps.length, "class", "classes")}` : "No subjects yet"), x.away.length ? "Part-time" : ""].filter(Boolean).join(", ")}</span>
                <span className="dim">{[x.room && (/^\d/.test(x.room) ? `Room ${x.room}` : x.room), about(x)].filter(Boolean).join(", ")}</span>
                <Icon name="right" />
              </button></li>
            ))}</ul>
          )}
          {s.teachers.length > 0 && !shown.length && <p className="dim">Nobody matches that.</p>}
        </section>
        <section className="card stack"><h2>Is there enough staff?</h2><p className="dim">Checked as you go, before you make anything.</p><Staffing s={s} onOpen={setEdit} /></section>
      </div>
      {t && <Edit key={t.id} s={s} t={t} onClose={close} />}
      {paste && <PasteList s={s} onClose={() => setPaste(false)} />}
    </Page>
  );
}
