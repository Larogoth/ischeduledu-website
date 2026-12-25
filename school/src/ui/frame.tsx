import type { ReactNode } from "react";
import { go } from "../../../app/src/router";
import { Icon } from "../../../app/src/ui/bits";
import { STEPS, leftIn } from "../guide";
import { setUi, undo, useCanUndo, useSchool, useUi } from "../store";

/** The step of the guide someone is on, kept in sight while they do it. */
function StepBar() {
  const s = useSchool();
  const { guide, step } = useUi();
  if (!guide) return null;
  const at = STEPS[step], left = leftIn(s, at, s.ticks), next = STEPS[step + 1];
  return (
    <aside className="step-bar" aria-label="Guide">
      <i aria-hidden="true">{step + 1}</i>
      <p><b>Step {step + 1} of {STEPS.length}: {at.name}</b> <span>{left ? `${left} of ${at.checks.length} still to check` : "All checked"}</span></p>
      <div className="head-tools">
        <a className="btn small" href="#/guide">Show the step</a>
        {next && <button className={`btn small${left ? "" : " primary"}`} onClick={() => { setUi({ step: step + 1 }); go(next.to); }}>Next: {next.name.toLowerCase()}</button>}
        <button className="icon-btn" aria-label="Hide the guide" onClick={() => setUi({ guide: false })}><Icon name="x" size={18} /></button>
      </div>
    </aside>
  );
}

export const UndoButton = () => {
  const can = useCanUndo();
  return <button className="btn" disabled={!can} onClick={undo}><Icon name="undo" />Undo</button>;
};

export function Page({ title, about, tools, back, children, wide }: { title: string; about?: ReactNode; tools?: ReactNode; back?: [string, string]; children: ReactNode; wide?: boolean }) {
  return (
    <main className={`page${wide ? " wide" : ""}`}>
      <StepBar />
      {back && <a className="back" href={`#${back[0]}`}><Icon name="left" size={18} />{back[1]}</a>}
      <header className="page-head">
        <h1>{title}</h1>
        <div className="head-tools">{tools}</div>
        {about && <p className="about">{about}</p>}
      </header>
      {children}
    </main>
  );
}

/** A count that goes up and down. */
export function Count({ value, min = 0, max = 99, onChange, label, unit = "" }: { value: number; min?: number; max?: number; onChange: (n: number) => void; label: string; unit?: string }) {
  return (
    <span className="counter" role="group" aria-label={label}>
      <button type="button" className="icon-btn" aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>–</button>
      <output>{value}{unit && ` ${unit}`}</output>
      <button type="button" className="icon-btn" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}

/** Any number of these. */
export function Chips<T extends string>({ options, on, onChange, label, color }: { options: [T, string][]; on: readonly T[]; onChange: (next: T[]) => void; label: string; color?: (v: T) => string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(([v, text]) => {
        const is = on.includes(v);
        return <button key={v} type="button" className="chip" aria-pressed={is} style={is && color ? { background: color(v), borderColor: color(v) } : undefined} onClick={() => onChange(is ? on.filter((x) => x !== v) : options.map(([o]) => o).filter((o) => o === v || on.includes(o)))}>{text}</button>;
      })}
    </div>
  );
}

export const Good = ({ children }: { children: ReactNode }) => <p className="note good"><Icon name="check" size={18} /><span>{children}</span></p>;
export const Bad = ({ children }: { children: ReactNode }) => <p className="note wrong"><Icon name="warn" size={18} /><span>{children}</span></p>;
