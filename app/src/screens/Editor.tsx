import { useEffect, useRef, useState } from "react";
import { usualGap } from "../engine/generate";
import { byStart, planFor } from "../engine/resolve";
import { formatDuration, formatTime, longDate } from "../engine/time";
import { PALETTE, uid, type Block, type ISODate, type Schedule } from "../engine/types";
import { go, guardLeaving, replace } from "../router";
import { saveSchedule, toast, uniqueName, update, useData } from "../store";
import { ColorPick, Icon, Strip, Switch, TimeInput } from "../ui/bits";

function check(blocks: Block[], h24: boolean) {
  const problems = new Map<string, string>();
  const tips: string[] = [];
  for (const b of blocks) if (b.end <= b.start) problems.set(b.id, "Has to end after it starts.");
  const sorted = [...blocks].sort(byStart);
  for (let i = 1; i < sorted.length; i++) {
    const [a, b] = [sorted[i - 1], sorted[i]];
    if (b.start < a.end && !problems.has(a.id) && !problems.has(b.id)) tips.push(`${a.name || "Untitled"} and ${b.name || "Untitled"} overlap from ${formatTime(b.start, h24)} to ${formatTime(Math.min(a.end, b.end), h24)}.`);
    else if (b.start - a.end > 20) tips.push(`${formatDuration(b.start - a.end)} open between ${a.name || "Untitled"} and ${b.name || "Untitled"}.`);
  }
  return { problems, tips };
}

export function Editor({ title, name: name0, blocks: blocks0, id, onSave, back, fixedName }: {
  title: string; name: string; blocks: Block[]; id?: string; back: string; fixedName?: boolean; onSave: (name: string, blocks: Block[]) => void;
}) {
  const { clock24 } = useData().settings;
  const [name, setName] = useState(name0);
  const [blocks, setBlocks] = useState<Block[]>(() => [...blocks0].sort(byStart));
  const [ripple, setRipple] = useState(false);
  const [tried, setTried] = useState(false);
  const [saved] = useState(() => JSON.stringify([name0, [...blocks0].sort(byStart)]));
  const now = JSON.stringify([name, blocks]);
  const state = useRef({ now, saved });
  state.current.now = now;
  const fresh = useRef<string | null>(null);

  useEffect(() => {
    guardLeaving(() => state.current.now !== state.current.saved);
    return () => guardLeaving(null);
  }, []);

  const set = (bid: string, patch: Partial<Block>) => setBlocks((all) => all.map((b) => (b.id === bid ? { ...b, ...patch } : b)));
  /** After a time is finished: move what follows by the same amount, then put rows in order. */
  const settle = (bid: string, part: "start" | "end", before: number, after: number) =>
    setBlocks((all) => {
      const me = all.find((b) => b.id === bid)!;
      const by = after - before;
      let next = all;
      if (part === "start" && me.end - by > before) next = next.map((b) => (b.id === bid ? { ...b, end: Math.min(1439, b.end + by) } : b)); // keep its length
      if (ripple) {
        const edge = part === "start" ? me.end : before;
        const later = next.filter((b) => b.id !== bid && b.start >= edge);
        const room = Math.min(...later.map((b) => 1439 - b.end), by);
        next = next.map((b) => (later.includes(b) ? { ...b, start: b.start + room, end: b.end + room } : b));
      }
      return [...next].sort(byStart);
    });
  const add = () => {
    const last = [...blocks].sort((a, b) => b.end - a.end)[0];
    const start = Math.min(last ? last.end + usualGap(blocks) : 480, 1429);
    const b: Block = { id: uid(), name: "", start, end: Math.min(1439, start + (last ? last.end - last.start : 50)), color: PALETTE[blocks.length % (PALETTE.length - 1)].hex, alert: true };
    fresh.current = b.id;
    setBlocks([...blocks, b]);
  };
  const { problems, tips } = check(blocks, clock24);
  const finalName = fixedName ? name : uniqueName(name, id);
  const save = () => {
    setTried(true);
    if (problems.size || !blocks.length) return;
    state.current.saved = state.current.now;
    guardLeaving(null);
    onSave(finalName, blocks.map((b, i) => ({ ...b, name: b.name.trim() || `Period ${i + 1}` })));
  };

  return (
    <main className="page editor">
      <a className="back" href={`#${back}`}><Icon name="left" size={18} />Back</a>
      <header className="page-head">
        <h1>{title}</h1>
        <button className="btn primary" onClick={save}><Icon name="check" />Save</button>
      </header>
      {!fixedName && (
        <label className="field"><span>Name</span>
          <input className="name-input" value={name} maxLength={80} placeholder="Regular day" onChange={(e) => setName(e.target.value)} />
          {name.trim() && finalName !== name.trim() && <small>You already have {name.trim()}, so this one will be called {finalName}.</small>}
        </label>
      )}
      <Strip blocks={blocks.filter((b) => b.end > b.start)} />
      <ul className="edit-rows card flush">
        {blocks.map((b, i) => (
          <li key={b.id} className={problems.has(b.id) ? "bad" : ""}>
            <ColorPick value={b.color} name={b.name || `class ${i + 1}`} onChange={(color) => set(b.id, { color })} />
            <input className="row-name" aria-label={`Name of class ${i + 1}`} value={b.name} maxLength={80} placeholder={`Period ${i + 1}`} autoFocus={fresh.current === b.id} onChange={(e) => set(b.id, { name: e.target.value })} />
            <div className="row-times">
              <TimeInput label={`${b.name || "Class"} starts`} value={b.start} onChange={(start) => set(b.id, { start })} onDone={(p, n) => settle(b.id, "start", p, n)} />
              <span aria-hidden="true">–</span>
              <TimeInput label={`${b.name || "Class"} ends`} value={b.end} bad={problems.has(b.id)} onChange={(end) => set(b.id, { end })} onDone={(p, n) => settle(b.id, "end", p, n)} />
            </div>
            <span className="row-len">{problems.get(b.id) ?? formatDuration(b.end - b.start)}</span>
            <div className="row-tools">
              <button className="icon-btn" role="switch" aria-checked={b.alert} aria-label={`Bell for ${b.name || "class"}`} title={b.alert ? "Bell on" : "Bell off"} onClick={() => set(b.id, { alert: !b.alert })}><Icon name={b.alert ? "bell" : "bellOff"} /></button>
              <button className="icon-btn" aria-label={`Remove ${b.name || "class"}`} title="Remove" onClick={() => { const keep = blocks; setBlocks(blocks.filter((x) => x.id !== b.id)); toast(`Removed ${b.name || "class"}`, { label: "Undo", run: () => setBlocks(keep) }); }}><Icon name="trash" /></button>
            </div>
          </li>
        ))}
        <li className="add-row"><button className="btn" onClick={add}><Icon name="plus" />Add a class</button></li>
      </ul>
      {tried && !blocks.length && <p className="note bad"><Icon name="warn" size={18} />Add at least one class before saving.</p>}
      {tried && problems.size > 0 && <p className="note bad"><Icon name="warn" size={18} />Fix the times marked in red, then save.</p>}
      {tips.map((t) => <p key={t} className="note"><Icon name="warn" size={18} />{t}</p>)}
      <div className="card"><Switch label="Move later classes too" note="When you change a time, everything after it shifts by the same amount." on={ripple} onChange={setRipple} /></div>
    </main>
  );
}

export function EditSchedule({ s }: { s?: Schedule }) {
  return (
    <Editor title={s ? "Edit schedule" : "New schedule"} name={s?.name ?? ""} blocks={s?.blocks ?? []} id={s?.id} back={s ? `/schedules/${s.id}` : "/schedules"}
      onSave={(name, blocks) => { const x = saveSchedule({ id: s?.id ?? uid(), name, blocks }); toast(`Saved ${x.name}`); replace(`/schedules/${x.id}`); }} />
  );
}

/** The same editor, for one date only. */
export function EditDay({ iso }: { iso: ISODate }) {
  const data = useData();
  const [plan] = useState(() => planFor(data, iso));
  return (
    <Editor title={longDate(iso)} fixedName name={plan.title} blocks={plan.blocks} back={`/today/${iso}`}
      onSave={(_, blocks) => {
        update((d) => ({ changes: { ...d.changes, [iso]: { note: d.changes[iso]?.note || "Changed for this day only", from: plan.title, blocks } } }));
        toast(`Changed ${longDate(iso)} only`);
        go(`/today/${iso}`);
      }} />
  );
}
