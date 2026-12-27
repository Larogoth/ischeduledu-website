import { useState } from "react";
import { go } from "../../../app/src/router";
import { Icon } from "../../../app/src/ui/bits";
import { FOR, STEPS, isDone, leftIn } from "../guide";
import { change, setUi, useMaybeSchool, useUi } from "../store";

export function Guide({ onGo }: { onGo: () => void }) {
  const s = useMaybeSchool();
  const { step, guide } = useUi();
  const [loose, setLoose] = useState<string[]>([]); // with no school started yet, ticks are only for show
  const ticks = s ? s.ticks : loose;
  const at = STEPS[step];
  const move = (n: number) => setUi({ step: n, guide: s ? true : guide });
  const tick = (id: string, on: boolean) => {
    const f = (list: string[]) => (on ? [...list, id] : list.filter((x) => x !== id));
    if (s) change((x) => ({ ...x, ticks: f(x.ticks) })); else setLoose(f);
  };
  return (
    <main className="page">
      <header className="page-head">
        <h1>How to make a master schedule</h1>
        <p className="about">For someone who has never made one. Each step says what to do, why it comes in that order, and what usually goes wrong. {FOR}</p>
      </header>
      <div className="guide">
        <nav className="card guide-steps" aria-label="Steps">
          {STEPS.map((x, i) => {
            const done = leftIn(s, x, ticks) === 0;
            return <button key={x.name} aria-current={i === step ? "step" : undefined} className={done ? "done" : ""} aria-label={`Step ${i + 1}: ${x.name}${done ? ", done" : ""}`} onClick={() => move(i)}><i>{done ? <Icon name="check" size={18} /> : i + 1}</i><span>{x.name}</span></button>;
          })}
        </nav>
        <article className="card stack guide-step">
          <p className="kicker dim">Step {step + 1} of {STEPS.length}</p>
          <h2>{at.name}</h2>
          <p className="lead-text">{at.what}</p>
          {at.go && (s ? <button className="btn primary" onClick={() => { setUi({ guide: true }); onGo(); go(at.to); }}>{at.go}<Icon name="right" /></button> : null)}
          <fieldset className="checks">
            <legend>Before you go on</legend>
            {at.checks.map((c) => {
              const auto = !!(s && c.done?.(s));
              return <label key={c.id}><input type="checkbox" checked={isDone(s, c, ticks)} disabled={auto} onChange={(e) => tick(c.id, e.target.checked)} /><span>{c.text}{auto && <small> Checked for you</small>}</span></label>;
            })}
          </fieldset>
          {at.why && <p className="note"><span><b>Why now?</b> {at.why}</span></p>}
          <p className="note"><span><b>Easy mistake:</b> {at.trap}</span></p>
          <div className="head-tools">
            {step > 0 && <button className="btn" onClick={() => move(step - 1)}>Back</button>}
            {step < STEPS.length - 1 && <button className={`btn${at.go && s ? "" : " primary"}`} onClick={() => move(step + 1)}>Next: {STEPS[step + 1].name.toLowerCase()}</button>}
            {!s && <a className="btn plain" href="#/start">Start a schedule</a>}
          </div>
        </article>
      </div>
    </main>
  );
}
