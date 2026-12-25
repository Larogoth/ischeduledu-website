import { useMemo, useState } from "react";
import { looksPinned, refit, usualGap, type FixedEvent } from "../engine/generate";
import { hostOf, isDuty, mainOf } from "../engine/duty";
import { planFor } from "../engine/resolve";
import { schoolOf, specialsFor } from "../engine/staff";
import { formatDuration, formatRange, longDate } from "../engine/time";
import type { Data, ISODate } from "../engine/types";
import { go } from "../router";
import { updateWithUndo, useData } from "../store";
import { Choice, Field, Icon, SchedulePick, Switch, TimeInput, hoursOf } from "../ui/bits";
import { Sheet } from "../ui/dialogs";

const without = <T,>(o: Record<string, T>, k: string) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k)) as Record<string, T>;
/** Everything special about one date, cleared. */
export const plainDay = (d: Data, iso: ISODate) => ({ changes: without(d.changes, iso), swaps: without(d.swaps, iso), daysOff: without(d.daysOff, iso) });

type Fit = "fit" | "stay" | "skip";
type Extra = FixedEvent & { id: string };

/** Late start, assembly, early release: re-fits one date and leaves the saved schedule alone. */
export function ChangeDay({ iso, onClose }: { iso: ISODate; onClose: () => void }) {
  const data = useData();
  const changed = iso in data.changes || iso in data.swaps || iso in data.daysOff;
  const normal = useMemo(() => planFor({ ...data, changes: without(data.changes, iso) }, iso), [data, iso]);
  const blocks = normal.blocks;
  const main = mainOf(blocks);
  const a = blocks.length ? Math.min(...main.map((b) => b.start)) : 480;
  const z = blocks.length ? Math.max(...main.map((b) => b.end)) : 900;
  /** A duty goes wherever its class goes. One on its own keeps its time. */
  const usual = (b: (typeof blocks)[number]): Fit => hostOf(b, blocks) ? "fit" : isDuty(b, blocks) || looksPinned(b) ? "stay" : "fit";

  const [how, setHow] = useState<"times" | "other" | "off">(blocks.length ? "times" : normal.off ? "off" : "other");
  const [start, setStart] = useState(a);
  const [end, setEnd] = useState(z);
  const [fits, setFits] = useState<Record<string, Fit>>(() => Object.fromEntries(blocks.map((b) => [b.id, usual(b)])));
  const [extra, setExtra] = useState<Extra[]>([]);
  const [split, setSplit] = useState(false);
  const [other, setOther] = useState<string | null>(data.swaps[iso] ?? null);
  const [label, setLabel] = useState(data.daysOff[iso] ?? "");

  const pick = (f: Fit) => new Set(blocks.filter((b) => fits[b.id] === f).map((b) => b.id));
  const result = refit(blocks, { start, end, pinned: pick("stay"), skip: pick("skip"), add: extra, split, passing: usualGap(blocks) });
  const touched = start !== a || end !== z || extra.length > 0 || split || blocks.some((b) => fits[b.id] !== usual(b));
  const lost = blocks.filter((b) => fits[b.id] === "stay" && !result.blocks.some((r) => r.id === b.id));

  const presets: [string, number, number][] = [["1 hour late", a + 60, z], ["2 hours late", a + 120, z], ["Out 1 hour early", a, z - 60], ["Out 2 hours early", a, z - 120]];
  const day = longDate(iso);
  const sent = specialsFor(data, iso, normal.letter);
  const swapTo = (id: string, what: string) => updateWithUndo(what, (d) => { const p = plainDay(d, iso); return { ...p, swaps: { ...p.swaps, [iso]: id } }; });
  const save = () => {
    if (how === "times") {
      const note = [start > a && `Starts ${formatDuration(start - a)} late`, start < a && "Starts early", end < z && `Out ${formatDuration(z - end)} early`, end > z && "Runs late",
        extra.length > 0 && extra.map((e) => e.name || "Event").join(", ")].filter(Boolean).join(" · ") || "Changed for this day only";
      updateWithUndo(`Changed ${day}`, (d) => ({ changes: { ...d.changes, [iso]: { note, from: normal.title, blocks: result.blocks } } }));
    } else if (how === "other" && other) {
      swapTo(other, `Changed ${day}`);
    } else if (how === "off") {
      updateWithUndo(`${day} is off`, (d) => { const p = plainDay(d, iso); return { ...p, daysOff: { ...p.daysOff, [iso]: label.trim() } }; });
    }
    onClose();
  };
  const ready = how === "times" ? touched && !result.errors.length && result.blocks.length > 0 : how === "other" ? !!other : true;

  return (
    <Sheet title={`Change ${day}`} wide onClose={onClose} foot={<>
      {changed && <button className="btn" onClick={() => { updateWithUndo(`${day} is back to normal`, (d) => plainDay(d, iso)); onClose(); }}>Back to normal</button>}
      <button className="btn primary" disabled={!ready} onClick={save}>Change this day</button>
    </>}>
      {sent.length > 0 && (
        <section className="ready">
          <h3>Ready from {schoolOf(sent[0].from ?? "") || "your school"}</h3>
          <div className="head-tools">{sent.map((s) => (
            <button key={s.id} className="btn two" aria-pressed={data.swaps[iso] === s.id} onClick={() => { swapTo(s.id, `${s.special!.name} on ${day}`); onClose(); }}>{s.special!.name}<small>{hoursOf(s, data.settings.clock24)}</small></button>
          ))}</div>
          <h3>Or change it yourself</h3>
        </section>
      )}
      <Choice label="What changed" value={how} onChange={setHow}
        options={[...(blocks.length ? [["times", "Different hours"] as ["times", string]] : []), ["other", "Another schedule"], ["off", "No school"]]} />

      {how === "other" && <Field label="Use this schedule instead, on this day only"><SchedulePick label="Schedule" none="Choose a schedule" value={other} onChange={setOther} /></Field>}
      {how === "off" && (
        <Field label="Reason (optional)" note={data.rotation.on && normal.letter && data.rotation.dayOff === "shift" ? "The rotation picks up where it left off on the next school day." : undefined}>
          <input value={label} maxLength={60} placeholder="Snow day" onChange={(e) => setLabel(e.target.value)} />
        </Field>
      )}

      {how === "times" && (
        <div className="split">
          <div className="stack">
            <div className="chips">
              {presets.filter(([, s, e]) => e - s >= 60).map(([t, s, e]) => (
                <button key={t} className="chip" aria-pressed={start === s && end === e} onClick={() => { setStart(s); setEnd(e); }}>{t}</button>
              ))}
            </div>
            <div className="pair">
              <Field label="Starts"><TimeInput label="Day starts" value={start} onChange={setStart} /></Field>
              <Field label="Ends"><TimeInput label="Day ends" value={end} onChange={setEnd} /></Field>
            </div>
            <ul className="fit-list">
              {blocks.map((b) => (
                <li key={b.id}>
                  <i className="dot" style={{ background: b.color }} /><b>{b.name}</b>
                  <Choice label={b.name} value={fits[b.id]} onChange={(f) => setFits({ ...fits, [b.id]: f })} options={[...(isDuty(b, blocks) && !hostOf(b, blocks) ? [] : [["fit", hostOf(b, blocks) ? "Go with class" : "Adjust"] as [Fit, string]]), ["stay", "Keep time"], ["skip", "Skip"]]} />
                </li>
              ))}
            </ul>
            {extra.map((x) => {
              const set = (p: Partial<Extra>) => setExtra(extra.map((y) => (y.id === x.id ? { ...y, ...p } : y)));
              return (
                <div className="extra" key={x.id}>
                  <input aria-label="Event name" value={x.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
                  <div className="pair">
                    <TimeInput label="Event starts" value={x.start} onChange={(v) => set({ start: v })} onDone={(p, n) => set({ end: Math.min(1439, x.end + n - p) })} />
                    <TimeInput label="Event ends" value={x.end} bad={x.end <= x.start} onChange={(v) => set({ end: v })} />
                  </div>
                  <button className="icon-btn" aria-label={`Remove ${x.name}`} onClick={() => setExtra(extra.filter((y) => y.id !== x.id))}><Icon name="x" /></button>
                </div>
              );
            })}
            <button className="btn" onClick={() => setExtra([...extra, { id: String(Date.now()), name: "Assembly", start, end: Math.min(start + 45, 1439), color: "#FFCF33" }])}><Icon name="plus" />Add an assembly or event</button>
            <Switch label="Let classes split around lunch" note="Fairer minutes, but a class may stop and start again." on={split} onChange={setSplit} />
          </div>
          <div className="preview">
            <h3>How the day will run</h3>
            {result.errors.map((e) => <p key={e} className="note bad"><Icon name="warn" size={18} />{e}</p>)}
            {lost.map((b) => <p key={b.id} className="note"><Icon name="warn" size={18} />{b.name} is outside these hours, so it's left out.</p>)}
            {result.notes.map((e) => <p key={e} className="note"><Icon name="warn" size={18} />{e}</p>)}
            <ol className="run">
              {result.blocks.map((b) => <li key={b.id}><i className="dot" style={{ background: b.color }} /><b>{b.name}</b><span>{formatRange(b.start, b.end, data.settings.clock24)}</span></li>)}
            </ol>
          </div>
        </div>
      )}
      {iso in data.changes && how === "times" && <button className="btn plain" onClick={() => go(`/day/${iso}`)}>Edit the current times by hand</button>}
    </Sheet>
  );
}
