import { go } from "../../../app/src/router";
import { Icon, plural, type IconName } from "../../../app/src/ui/bits";
import { Logo } from "../../../app/src/ui/clock";
import { cleanSchool } from "../engine/clean";
import { review } from "../engine/review";
import { FOR, STEPS } from "../guide";
import { open, setSample, setUi, useMaybeSchool, useSample, useUi } from "../store";
import { Bad, Good } from "../ui/frame";

const WAYS: [string, IconName, string, string, () => void][] = [
  ["sheet", "grid", "Bring in our spreadsheet", "Paste it from Excel or Google Sheets. It finds clashes and makes everyone's own schedule.", () => go("/sheet")],
  ["scratch", "pencil", "Start from scratch", "A guide walks you through it, one step at a time.", () => { open(cleanSchool({ how: "scratch", cycle: "week" })); setUi({ guide: true, step: 0 }); go("/guide"); }],
  ["sample", "search", "Look at a sample school", "A made-up K-8 school with 18 classes. Move things around and see what happens.", () => { setSample(true); go("/schedule"); }],
  ["open", "down2", "Open a copy", "From a backup, or one that someone sent you.", () => go("/open")],
];

const Ways = ({ list }: { list: typeof WAYS }) => (
  <div className="stack ways">
    {list.map(([id, icon, name, about, run]) => (
      <button key={id} className="pick" onClick={run}><Icon name={icon} size={28} /><span><b>{name}</b><small>{about}</small></span><Icon name="right" /></button>
    ))}
  </div>
);

export function Start() {
  const s = useMaybeSchool();
  const sample = useSample();
  const { step } = useUi();
  if (!s || sample) {
    return (
      <main className="page welcome school-welcome">
        <Logo size={96} />
        <h1>Make your school's master schedule</h1>
        <p>Every teacher, every class, every period, on one board. When it's done, each teacher opens a link and has their own day in iSchedulEDU.</p>
        <Ways list={WAYS.filter(([id]) => !sample || id !== "sample")} />
        <p className="fine">{FOR} It's free, and it stays on this device until you hand it out. You never enter a student's name.</p>
        <a href="/app/">Just need your own schedule? Open iSchedulEDU</a>
      </main>
    );
  }
  const problems = review(s).filter((p) => p.serious), left = s.lessons.filter((l) => !l.slot).length;
  const next: [string, string] = !s.lessons.length ? [STEPS[step].to, step ? `Step ${step + 1}: ${STEPS[step].name}` : "Open the guide"] : problems.length || left ? ["/schedule", "Fix what's left"] : ["/hand", "Hand it out"];
  return (
    <main className="page">
      <header className="page-head"><h1>{s.name.trim() || "Your school"}</h1></header>
      <div className="split">
        <section className="card stack">
          <h2>Where things are</h2>
          <ul className="facts">
            <li><b>{s.groups.length}</b>{s.groups.length === 1 ? "class" : "classes"} in {plural(s.grades.length, "grade")}</li>
            <li><b>{s.teachers.length}</b>{s.teachers.length === 1 ? "teacher" : "teachers"}</li>
            <li><b>{s.lessons.length - left}</b>{s.lessons.length ? `of ${plural(s.lessons.length, "class period")} placed` : "class periods placed so far"}</li>
          </ul>
          {s.lessons.length > 0 && (problems.length ? <Bad>{problems.length === 1 ? "There's one thing" : `There are ${problems.length} things`} to fix.</Bad> : <Good>Nobody is in two places at once, and everyone has lunch.</Good>)}
          <a className="btn primary" href={`#${next[0]}`}>{next[1]}<Icon name="right" /></a>
        </section>
        <section className="stack">
          <h2>Something else</h2>
          <Ways list={WAYS.filter(([id]) => id === "sheet" || id === "sample" || id === "open")} />
        </section>
      </div>
    </main>
  );
}
