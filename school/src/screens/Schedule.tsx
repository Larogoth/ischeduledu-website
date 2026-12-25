import { useCallback, useEffect, useMemo, useState } from "react";
import { toast, useData } from "../../../app/src/store";
import { Choice, Field, Icon, Switch, plural } from "../../../app/src/ui/bits";
import { Sheet } from "../../../app/src/ui/dialogs";
import { advise, fill, whyStuck, type Idea } from "../engine/advice";
import { gradeColor, periodsOf } from "../engine/days";
import { join, patchLesson, setTeachers, subjectNamed } from "../engine/edit";
import { busyWith } from "../engine/hand";
import { choicesFor, fitAround, force, type Choice as Move } from "../engine/move";
import { gradeWord } from "../engine/people";
import { review, type Problem } from "../engine/review";
import { shortages, type Result } from "../engine/solve";
import { brief } from "../engine/time";
import { allDays, count, dayNames, has, look, nameOf, shortDays, spanOf, uid, type Lesson, type School } from "../engine/types";
import { change, undo, useSchool } from "../store";
import { Bad, Chips, Good, Page, UndoButton } from "../ui/frame";
import { Board, type Lens, type Spot } from "../ui/board";
import { Working, type Job } from "../ui/build";
import { Cover } from "./Cover";

const names = (x: string[]) => (x.length < 3 ? x.join(" and ") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);
/** What was found by comparing two versions of the lessons. */
const differ = (a: Lesson[], b: Lesson[]) => { const old = new Map(a.map((l) => [l.id, l])); return b.filter((l) => { const o = old.get(l.id); return !o || o.slot !== l.slot || o.days !== l.days; }).map((l) => l.id); };

/** Everything that can be done with one class: a new time, another teacher, a lock. */
function LessonPanel({ s, l, onClose, onChanged }: { s: School; l: Lesson; onClose: () => void; onChanged: (ids: string[]) => void }) {
  const { clock24 } = useData().settings;
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [anyway, setAnyway] = useState(false);
  useEffect(() => {
    document.querySelector(".slot.on")?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [l.id, onClose]);
  useEffect(() => {
    setMoves(null);
    // The panel shows first, then the thinking starts.
    const t = setTimeout(() => setMoves(choicesFor(s, l)), 30);
    return () => clearTimeout(t);
  }, [s, l]);
  const k = look(s), name = nameOf(s, l), lead = l.teachers[0] ?? "";
  const slotName = (id: string) => k.slot.get(id)?.name ?? "";
  const put = (changed: Lesson, say: string, always = false) => {
    const r = always ? null : fitAround(s, changed);
    const lessons = r ? r.lessons : force(s, changed);
    const others = r?.others.length ?? 0;
    change((x) => ({ ...x, lessons }), { say: `${say}${others ? ` ${plural(others, "other")} moved too.` : ""}${!r && !always ? " It clashes with something, so check the list." : ""}` });
    onChanged(differ(s.lessons, lessons));
  };
  const span = spanOf(s, l);
  const free = (id: string) => !span || Array.from({ length: s.days }, (_, d) => d).every((d) => !has(l.days, d) || !busyWith({ ...s, lessons: s.lessons.filter((x) => x.id !== l.id) }, k.teacher.get(id)!, d, span));
  const grade = k.group.get(l.groups[0] ?? "")?.grade;
  const can = (id: string) => { const t = k.teacher.get(id)!; return t.subjects.includes(l.subject) && (!t.grades.length || !grade || t.grades.includes(grade)); };
  const people = s.teachers.filter((t) => !l.teachers.slice(1).includes(t.id)).map((t) => ({ t, free: free(t.id), can: can(t.id) }));
  const groups: [string, typeof people][] = [["Can teach it, free then", people.filter((p) => p.free && p.can)], ["Free then", people.filter((p) => p.free && !p.can)], ["Busy then", people.filter((p) => !p.free)]];
  const setWho = (teachers: string[], say: string) => {
    const x = setTeachers(s, l.id, teachers), changed = x.lessons.find((y) => y.id === l.id)!;
    const r = l.slot ? fitAround(x, changed) : null;
    change(() => ({ ...x, lessons: r?.lessons ?? x.lessons }), { say: `${say}${r?.others.length ? ` ${plural(r.others.length, "other")} moved too.` : ""}` });
    if (r) onChanged(differ(s.lessons, r.lessons));
  };
  return (
    <section className="card stack lesson-panel" aria-label={name}>
      <div className="card-head"><h2>{name}{lead && ` with ${k.teacher.get(lead)?.name}`}</h2><button className="btn small" onClick={onClose}>Close</button></div>
      <p className="dim">{l.slot ? `It's in ${periodsOf(s, l)} now${count(l.days) < s.days ? `, on ${names(dayNames(s).filter((_, d) => has(l.days, d)))}` : ""}. Pick a new time, and whatever is in the way gets moved for you.` : `It doesn't have a time yet. ${whyStuck(s, l)}`}</p>
      <div className="two-one">
        <div className="stack">
      {l.locked ? <p className="note"><Icon name="lock" size={18} />This one is locked. Turn that off to move it.</p> : !moves ? <p className="dim" role="status">Checking every period…</p> : (
        <div className="moves">{moves.map(({ slot, result, why }) => {
          const x = k.slot.get(slot)!;
          return (
            <button key={slot} disabled={!result && !anyway} className={result ? "" : "no"} onClick={() => result ? (change((y) => ({ ...y, lessons: result.lessons }), { say: `Moved ${name} to ${slotName(slot)}.${result.others.length ? ` ${plural(result.others.length, "other")} moved too.` : ""}` }), onChanged(differ(s.lessons, result.lessons))) : put({ ...l, slot }, `Put ${name} in ${slotName(slot)}.`, true)}>
              <b>{x.name}, {brief(x, clock24).split(" – ")[0]}</b>
              <span>{!result ? why : !result.others.length ? "Free. Nothing else moves." : result.others.length === 1 ? `Moves ${nameOf(s, result.others[0])} too.` : `Works if ${result.others.length} others move.`}</span>
            </button>
          );
        })}</div>
      )}
      {!l.locked && moves?.some((m) => !m.result) && <div><button className="linkish" onClick={() => setAnyway(!anyway)}>{anyway ? "Only show what works" : "Put it somewhere that doesn't work"}</button></div>}
        </div>
        <div className="stack">
      <div className="pair">
        <Field label="Teacher"><select value={lead} onChange={(e) => setWho([e.target.value, ...l.teachers.slice(1)].filter(Boolean), e.target.value ? `${k.teacher.get(e.target.value)?.name} has ${name} now.` : `${name} has no teacher now.`)}>
          <option value="">No teacher</option>{groups.map(([title, list]) => list.length > 0 && <optgroup key={title} label={title}>{list.map(({ t }) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>)}
        </select></Field>
        <Field group label="Co-teachers">
          {l.teachers.slice(1).map((id) => <div className="help-row" key={id}><b>{k.teacher.get(id)?.name}</b><button className="icon-btn" aria-label={`Remove ${k.teacher.get(id)?.name}`} onClick={() => setWho(l.teachers.filter((x) => x !== id), `${k.teacher.get(id)?.name} isn't in ${name} now.`)}><Icon name="x" size={18} /></button></div>)}
          <select aria-label="Add a co-teacher" value="" disabled={!lead} onChange={(e) => e.target.value && setWho([...l.teachers, e.target.value], `${k.teacher.get(e.target.value)?.name} co-teaches ${name} now.`)}>
            <option value="">Add one</option>{people.filter((p) => p.t.id !== lead).sort((a, b) => +b.free - +a.free).map(({ t, free }) => <option key={t.id} value={t.id}>{t.name}{free ? "" : " (busy then)"}</option>)}
          </select>
        </Field>
      </div>
      {s.days > 1 && <Field group label="Days"><Chips label="Days" options={shortDays(s).map((d, i) => [String(i), d])} on={shortDays(s).flatMap((_, i) => (has(l.days, i) ? [String(i)] : []))} onChange={(next) => next.length && put({ ...l, days: next.reduce((m, d) => m | 1 << +d, 0) }, `Changed the days of ${name}.`)} /></Field>}
      <div className="stack">
        <Switch label="Lock it here" note="It stays put when other classes move, and when you make a new schedule." on={l.locked} onChange={(locked) => l.slot && change((x) => patchLesson(x, l.id, { locked }))} />
        <div className="row-end"><button className="btn small plain warn" onClick={() => { onClose(); change((x) => ({ ...x, lessons: x.lessons.filter((y) => y.id !== l.id) }), { say: `Removed ${name}` }); }}><Icon name="trash" size={18} />Remove this class</button></div>
      </div>
        </div>
      </div>
    </section>
  );
}

function AddLesson({ s, at, onClose, onChanged }: { s: School; at: Spot; onClose: () => void; onChanged: (ids: string[]) => void }) {
  const k = look(s), slot = k.slot.get(at.slot)!;
  const [group, setGroup] = useState(at.group ?? "");
  const [subject, setSubject] = useState("");
  const [other, setOther] = useState("");
  const [teacher, setTeacher] = useState(at.teacher ?? "");
  const [days, setDays] = useState<string[]>(shortDays(s).map((_, i) => String(i)));
  const here = s.groups.filter((g) => k.grade.get(g.grade)?.bell === slot.bell);
  const mask = days.reduce((m, d) => m | 1 << +d, 0);
  const free = (id: string) => Array.from({ length: s.days }, (_, d) => d).every((d) => !has(mask, d) || !busyWith(s, k.teacher.get(id)!, d, slot));
  const who = s.teachers.map((t) => ({ t, free: free(t.id) })).sort((a, b) => +b.free - +a.free);
  const add = () => {
    let x = s, id = subject;
    if (subject === "+") { const r = subjectNamed(s, other); x = r.school; id = r.id; }
    const l: Lesson = { id: uid(), subject: id, groups: group ? [group] : [], teachers: teacher ? [teacher] : [], slot: at.slot, len: 1, days: mask || allDays(s), locked: false };
    change(() => ({ ...x, lessons: [...x.lessons, l] }), { say: `Added ${nameOf({ ...x, lessons: [] }, l)}` });
    onChanged([l.id]);
    onClose();
  };
  return (
    <Sheet title={`Add a class in ${slot.name}`} onClose={onClose} foot={<button className="btn primary" disabled={(!group && !teacher) || !subject || (subject === "+" && !other.trim()) || !mask} onClick={add}>Add it</button>}>
      <Field label="Class"><select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">None</option>{here.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
      <Field label="Subject"><select value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">Choose one</option>{s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="+">Something else</option></select></Field>
      {subject === "+" && <Field label="Name of the subject"><input value={other} maxLength={40} autoFocus onChange={(e) => setOther(e.target.value)} /></Field>}
      <Field label="Teacher"><select value={teacher} onChange={(e) => setTeacher(e.target.value)}><option value="">No teacher yet</option>{who.map(({ t, free }) => <option key={t.id} value={t.id}>{t.name}{free ? "" : " (busy then)"}</option>)}</select></Field>
      {s.days > 1 && <Field group label="Days"><Chips label="Days" options={shortDays(s).map((d, i) => [String(i), d])} on={days} onChange={setDays} /></Field>}
    </Sheet>
  );
}

/** What the checker found, worst first. */
function Problems({ s, list, onShow }: { s: School; list: Problem[]; onShow: (p: Problem) => void }) {
  const [all, setAll] = useState(false);
  const bad = list.filter((p) => p.serious && p.kind !== "no-time"), small = list.filter((p) => !p.serious);
  if (!s.lessons.length) return null;
  const row = (p: Problem, i: number) => {
    const [a, b] = p.lessons.map((id) => s.lessons.find((l) => l.id === id));
    const same = a && b && a.slot === b.slot && a.len === b.len;
    const one = same && (p.kind === "class-twice" ? !a.subject || !b.subject || a.subject === b.subject : p.kind === "teacher-twice" && a.subject === b.subject);
    return (
      <li key={i} className={`note ${p.serious ? "wrong" : ""}`}><Icon name="warn" size={18} /><span>{p.text}</span>
        <span className="note-tools">
          {one && <button className="btn small" onClick={() => change((x) => join(x, a.id, b.id), { say: p.kind === "class-twice" ? "They teach it together now." : "Those classes are together now." })}>{p.kind === "class-twice" ? "They teach together" : "They're together"}</button>}
          {(p.lessons.length > 0 || p.teacher || p.group) && <button className="btn small" onClick={() => onShow(p)}>Show</button>}
        </span>
      </li>
    );
  };
  return (
    <div className="stack problems" aria-live="polite">
      {!bad.length ? <Good>{s.lessons.some((l) => !l.slot) ? "No clashes in what's placed so far." : "Nobody is in two places at once, and everyone has lunch and planning."}</Good> : (
        <><h2>{bad.length === 1 ? "One thing to fix" : `${bad.length} things to fix`}</h2><ul>{(all ? bad : bad.slice(0, 4)).map(row)}</ul></>
      )}
      {small.length > 0 && all && <><h3>Worth a look</h3><ul>{small.map(row)}</ul></>}
      {(bad.length > 4 || small.length > 0) && <div><button className="linkish" onClick={() => setAll(!all)}>{all ? "Show less" : [bad.length > 4 ? `${bad.length - 4} more to fix` : "", small.length ? `${plural(small.length, "smaller thing")} worth a look` : ""].filter(Boolean).join(", ")}</button></div>}
    </div>
  );
}

/** When a class has no time: why, and changes that have been tried and work. */
function WontFit({ s, stuck, onTry }: { s: School; stuck: Lesson[]; onTry: (i: Idea) => void }) {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let gone = false;
    setIdeas([]);
    setBusy(true);
    void (async () => {
      await new Promise((r) => setTimeout(r, 300));
      const it = advise(s);
      for (;;) {
        if (gone) return;
        const r = it.next();
        setIdeas((old) => (r.value.length === old.length ? old : [...r.value]));
        if (r.done) break;
        await new Promise((x) => setTimeout(x));
      }
      setBusy(false);
    })();
    return () => { gone = true; };
  }, [s]);
  const said = [...new Set(stuck.map((l) => nameOf(s, l)))];
  const grade = look(s).group.get(stuck[0].groups[0] ?? "")?.grade, g = s.grades.find((x) => x.id === grade);
  const double = g?.needs.find((n) => n.len > 1);
  return (
    <>
      <section className="alert">
        <h2>{stuck.length === 1 ? `One class doesn't fit: ${said[0]}` : `${stuck.length} classes don't fit: ${said.slice(0, 5).join(", ")}${said.length > 5 ? ` and ${said.length - 5} more` : ""}`}</h2>
        <p>{whyStuck(s, stuck[0])}{ideas.some((i) => i.button === "Split it up") && g && double ? ` ${g.name} also has a double period of ${s.subjects.find((x) => x.id === double.subject)?.name}, which leaves fewer ways to arrange the day.` : ""}</p>
      </section>
      <section className="card stack">
        <h2>{ideas.length ? "Any one of these would make it work" : busy ? "Looking for a change that works" : "No single change fixes this one"}</h2>
        {ideas.map((i) => <div className="fix" key={i.text}><p>{i.text}</p><button className="btn primary" onClick={() => onTry(i)}>{i.button}</button></div>)}
        {busy ? <p className="dim" role="status">Trying things out. It only suggests what it has tested.</p> : !ideas.length && <p>Check that no grade has too many periods, and that you have enough teachers. Then make it again. You can also tap a class below to see where it could go.</p>}
      </section>
    </>
  );
}

export function Schedule() {
  const s = useSchool();
  const { clock24 } = useData().settings;
  const [lens, setLens] = useState<Lens>("teacher");
  const [wanted, setDay] = useState(0);
  const [grades, setGrades] = useState<string[]>([]);
  const [pick, setPick] = useState("");
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState<Spot | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [again, setAgain] = useState(false);
  const [keep, setKeep] = useState(false);
  const [won, setWon] = useState<{ text: string; lessons: Lesson[] } | null>(null);
  const day = Math.min(wanted, s.days - 1);
  const list = useMemo(() => review(s), [s]);
  const wrong = useMemo(() => new Set(list.filter((p) => p.serious).flatMap((p) => p.lessons)), [list]);
  const stuck = s.lessons.filter((l) => !l.slot);
  const l = s.lessons.find((x) => x.id === pick);
  const rules = s.grades.some((g) => g.needs.length || g.specials.slots.length);
  const show = useCallback((id: string) => { setPick((was) => (was === id ? "" : id)); setFresh(new Set()); }, []);
  const changed = useCallback((ids: string[]) => { setFresh(new Set(ids)); setPick(""); }, []);
  const closePanel = useCallback(() => setPick(""), []);
  const make = (school: School, done: (r: Result) => void, keepTeachers = false) => { setPick(""); setWon(null); setFresh(new Set()); setJob({ school, options: { keepTeachers, seed: 1 + Math.floor(Math.random() * 9999) }, done }); };
  const start = () => {
    setAgain(false);
    make(s, (r) => {
      const had = s.lessons.length > 0;
      change((x) => ({ ...x, lessons: r.lessons }));
      if (!r.left && !r.unstaffed) toast(had ? "Made a new one" : "It all fits", had ? { label: "Undo", run: undo } : undefined);
    }, keep);
  };
  const attempt = (i: Idea) => make(i.school, (r) => {
    change(() => ({ ...i.school, lessons: r.lessons }));
    if (!r.left && !r.unstaffed) setWon({ text: i.text, lessons: r.lessons });
  });
  const showProblem = (p: Problem) => {
    setDay(p.day);
    setGrades([]);
    setLens(p.kind === "class-twice" || p.kind === "nowhere" || p.kind === "missing" ? "class" : "teacher");
    setFresh(new Set(p.lessons));
    setPick(p.lessons[p.lessons.length - 1] ?? "");
    const name = p.group ?? p.teacher;
    if (!p.lessons.length && name) setTimeout(() => [...document.querySelectorAll(".school-board tbody th")].find((x) => x.firstChild?.textContent === (s.groups.find((g) => g.id === name) ?? s.teachers.find((t) => t.id === name))?.name)?.scrollIntoView({ block: "center" }), 50);
  };

  if (!s.lessons.length && !rules) {
    return (
      <Page title="Schedule" about="Every teacher and class on one board.">
        <p className="empty">There's nothing to place yet. Add your grades, what they take, and who can teach it. Or bring in the spreadsheet you already have.
          <span className="head-tools"><a className="btn primary" href="#/guide">Open the guide</a><a className="btn" href="#/sheet">Bring in a spreadsheet</a></span></p>
      </Page>
    );
  }
  return (
    <Page wide title="Schedule" about={s.lessons.length ? "Tap a class to see where it can go, change its teacher, or lock it." : "Everything you've set goes in, and it finds a time for every class."} tools={<>
      {s.lessons.length > 0 && <UndoButton />}
      {s.lessons.length > 0 && <a className="btn" href="#/duties"><Icon name="cup" />Duties</a>}
      {s.lessons.length > 0 && rules && <button className="btn" onClick={() => setAgain(true)}><Icon name="swap" />Make a new one</button>}
    </>}>
      {!s.lessons.length ? <First s={s} onStart={start} /> : <>
        {won && won.lessons === s.lessons && <section className="card stack fits"><h2>Everything fits</h2><p>Done: {won.text} Every class has a teacher, and every teacher has lunch and planning.</p><div><button className="btn" onClick={() => { undo(); setWon(null); }}>Undo</button></div></section>}
        {stuck.length > 0 && rules && s.how !== "sheet" && <WontFit s={s} stuck={stuck} onTry={attempt} />}
        {!(won && won.lessons === s.lessons) && <Problems s={s} list={list} onShow={showProblem} />}
        {stuck.length > 0 && <section className="card stack"><h2>Not placed yet</h2><div className="chips">{stuck.map((x) => <button key={x.id} className="chip" aria-pressed={pick === x.id} onClick={() => show(x.id)}>{nameOf(s, x)}</button>)}</div></section>}
        <div className="board-bar">
          <Choice<Lens> label="Show" value={lens} onChange={setLens} options={[["teacher", "By teacher"], ["class", "By class"], ["free", "Who's free"]]} />
          {s.days > 1 && <Choice label="Day" value={day} onChange={setDay} options={shortDays(s).map((d, i) => [i, d])} />}
          {s.grades.length > 1 && <Chips label="Only these grades" options={s.grades.map((g) => [g.id, gradeWord(s, g.id)])} on={grades} color={(g) => gradeColor(s, g)} onChange={setGrades} />}
        </div>
        {lens === "free" && <Cover s={s} day={day} />}
        <Board s={s} lens={lens} day={day} grades={grades} h24={clock24} pick={pick} fresh={fresh} wrong={wrong} onPick={show} onAdd={setAdding} />
        {l && <LessonPanel key={l.id} s={s} l={l} onClose={closePanel} onChanged={changed} />}
      </>}
      {adding && <AddLesson s={s} at={adding} onClose={() => setAdding(null)} onChanged={changed} />}
      {again && <Sheet title="Make a new schedule" onClose={() => setAgain(false)} foot={<button className="btn primary" onClick={start}>Make it</button>}>
        <p>It works out new times for everything that isn't locked. {s.lessons.some((x) => x.locked) ? `${plural(s.lessons.filter((x) => x.locked).length, "class", "classes")} will stay where ${s.lessons.filter((x) => x.locked).length === 1 ? "it is" : "they are"}.` : "Lock any class you want to stay where it is."} You can undo it.</p>
        <Switch label="Keep who teaches what" note={keep ? "Only the times change." : "It also shares the classes out among your teachers again."} on={keep} onChange={setKeep} />
        <Warnings s={s} />
      </Sheet>}
      {job && <Working job={job} onClose={() => setJob(null)} />}
    </Page>
  );
}

/** Things that would keep a schedule from working, said before it's made. */
function Warnings({ s }: { s: School }) {
  const { short, specials } = useMemo(() => shortages(s), [s]);
  const over = s.grades.filter((g) => { const f = fill(s, g); return f.used > f.open; });
  const under = s.grades.filter((g) => { const f = fill(s, g); return f.used < f.open && f.classes.length > 0; });
  return (
    <>
      {over.map((g) => { const f = fill(s, g); return <Bad key={g.id}>{g.name} takes {f.used} periods, and there's only room for {f.open}. <a href="#/classes">Classes</a></Bad>; })}
      {short.map((x) => <Bad key={x.grade + x.subject}>{plural(x.classes, "class", "classes")} of {s.grades.find((g) => g.id === x.grade)?.name} {s.subjects.find((y) => y.id === x.subject)?.name} {x.classes === 1 ? "has" : "have"} nobody to teach {x.classes === 1 ? "it" : "them"}. <a href="#/teachers">Teachers</a></Bad>)}
      {specials.map((x) => <Bad key={x.grade}>{s.grades.find((g) => g.id === x.grade)?.name} sends more classes to specials at once than there are places for. <a href="#/classes">Classes</a></Bad>)}
      {under.length > 0 && <p className="note"><Icon name="warn" size={18} /><span>{names(under.map((g) => g.name))} {under.length === 1 ? "has" : "have"} open periods. That's fine, but those classes will have nowhere to be. <a href="#/classes">Classes</a></span></p>}
    </>
  );
}

function First({ s, onStart }: { s: School; onStart: () => void }) {
  return (
    <section className="card stack first">
      <h2>Ready to place {plural(s.groups.length, "class", "classes")}</h2>
      <p>It fits every subject around the lunches and specials you've set, and keeps lunch and planning for every teacher.</p>
      <Warnings s={s} />
      <div><button className="btn primary big" onClick={onStart}>Make the schedule</button></div>
    </section>
  );
}
