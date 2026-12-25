import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { hasMine, inOrder, roleOf, studentCopy } from "../engine/duty";
import { formatDuration, formatRange } from "../engine/time";
import { LETTERS, uid, type Data, type Schedule } from "../engine/types";
import { go } from "../router";
import { deleteSchedule, saveSchedule, toast, update, updateWithUndo, useData } from "../store";
import { Icon, Strip, countOf, hoursOf } from "../ui/bits";
import { Sheet } from "../ui/dialogs";
import { canPrint } from "../pwa";
import { PrintSheet } from "../ui/PrintSheet";
import { useSheetFonts } from "../ui/files";
import { ShareSheet, shareLink, sharePdf } from "./Share";

const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function usedOn(d: Data, id: string): string {
  const days = [1, 2, 3, 4, 5, 6, 0].filter((i) => d.week[i].plan === id);
  const week = days.join() === "1,2,3,4,5" ? "Mon–Fri" : days.map((i) => SHORT[i]).join(", ");
  const letters = d.rotation.on ? LETTERS.slice(0, d.rotation.days).filter((l) => d.rotation.plans[l] === id).map((l) => `${l} day`).join(", ") : "";
  return [week, letters].filter(Boolean).join(" · ");
}

export function NewSheet({ onClose }: { onClose: () => void }) {
  const row = (icon: Parameters<typeof Icon>[0]["name"], title: string, note: string, to: string) => (
    <button className="pick" onClick={() => go(to)}><Icon name={icon} size={28} /><span><b>{title}</b><small>{note}</small></span><Icon name="right" /></button>
  );
  return (
    <Sheet title="New schedule" onClose={onClose}>
      <div className="stack">
        {row("today", "Make equal classes", "Give the hours, lunch and number of classes. The times are worked out for you.", "/build")}
        {row("pencil", "Enter my own times", "Type each class and when it starts and ends.", "/schedules/new")}
        {row("down2", "Import", "Scan a code, paste a link or open a file.", "/import")}
      </div>
    </Sheet>
  );
}

export function Library({ startNew = false }: { startNew?: boolean }) {
  const data = useData();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(startNew);
  const needle = q.trim().toLowerCase();
  const list = data.schedules
    .map((s) => ({ s, hits: needle ? s.blocks.filter((b) => b.name.toLowerCase().includes(needle)) : [] }))
    .filter(({ s, hits }) => !needle || hits.length || s.name.toLowerCase().includes(needle));
  return (
    <main className="page">
      <header className="page-head">
        <h1>Schedules</h1>
        <button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" />New schedule</button>
      </header>
      {data.schedules.length > 1 && (
        <label className="search"><Icon name="search" /><input type="search" placeholder="Search schedules and classes" aria-label="Search schedules and classes" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      )}
      <ul className="library">
        {list.map(({ s, hits }) => (
          <li key={s.id}>
            <a className="card" href={`#/schedules/${s.id}`}>
              <h2>{s.name}</h2>
              <Strip blocks={s.blocks} />
              <p>{hoursOf(s, data.settings.clock24)}<span className="dim">{countOf(s.blocks)}</span></p>
              {hits.length > 0 ? <p className="dim">Has {hits.map((b) => b.name).join(", ")}</p> : <p className={usedOn(data, s.id) ? "used" : "dim"}>{usedOn(data, s.id) || (s.special ? "For Change today" : "Not on the calendar")}</p>}
            </a>
          </li>
        ))}
      </ul>
      {!data.schedules.length && <p className="empty">No schedules yet. Make your first one and it'll show up here.</p>}
      {data.schedules.length > 0 && !list.length && <p className="empty">Nothing matches "{q}".</p>}
      {adding && <NewSheet onClose={() => { setAdding(false); if (startNew) go("/schedules"); }} />}
    </main>
  );
}

export function SchedulePage({ s }: { s: Schedule }) {
  const data = useData();
  const [sharing, setSharing] = useState(false);
  const h24 = data.settings.clock24;
  const forClass = useMemo(() => studentCopy(s), [s]);
  const mine = hasMine(s.blocks);
  const [printed, setPrinted] = useState<"mine" | "class">("mine");
  // Whoever scans a page on the wall sees the day without the teacher's own duties.
  const link = useMemo(() => shareLink(forClass), [forClass]);
  const print = (which: typeof printed) => {
    if (!canPrint()) return void sharePdf(which === "mine" ? s : forClass, h24);
    flushSync(() => setPrinted(which));
    window.print();
  };
  useSheetFonts();
  const toggleDay = (i: number) => {
    const old = data.week[i].plan;
    const other = old && old !== s.id ? data.schedules.find((x) => x.id === old) : null;
    const patch = (d: Data) => ({ week: d.week.map((w, j) => (j === i ? { ...w, plan: old === s.id ? null : s.id } : w)) });
    if (other) updateWithUndo(`${FULL[i]} now uses ${s.name} instead of ${other.name}`, patch);
    else update(patch);
  };
  const copy = () => {
    const c = saveSchedule({ ...s, from: undefined, special: undefined, id: uid(), name: `${s.name} copy`, blocks: s.blocks.map((b) => ({ ...b, id: uid() })) });
    toast(`Made ${c.name}`);
    go(`/schedules/${c.id}`);
  };
  const blocks = inOrder(s.blocks);
  return (
    <main className="page printable">
      <a className="back" href="#/schedules"><Icon name="left" size={18} />Schedules</a>
      <header className="page-head">
        <div><h1>{s.name}</h1><p>{hoursOf(s, h24)}{blocks.length > 0 && <>, {countOf(blocks)}</>}</p></div>
        <div className="head-tools">
          <a className="btn primary" href={`#/schedules/${s.id}/edit`}><Icon name="pencil" />Edit</a>
          <button className="btn" onClick={() => setSharing(true)} disabled={!blocks.length}><Icon name="share" />Share</button>
        </div>
      </header>
      <Strip blocks={blocks} />
      <div className="sched-grid">
        <ol className="rows card flush">
          {blocks.map((b) => (
            <li key={b.id} className={roleOf(b, blocks) === "class" ? undefined : "duty"}>
              <i className="bar" style={{ background: b.color }} />
              <b>{b.name}</b>
              <span className="when">{formatRange(b.start, b.end, h24)}{roleOf(b, blocks) !== "class" && <em>{roleOf(b, blocks) === "me" ? "Duty, just for you" : "Duty, shown to everyone"}</em>}</span>
              <span className="dim">{formatDuration(b.end - b.start)}</span>
              <button className="icon-btn no-print" role="switch" aria-checked={b.alert} aria-label={`Bell for ${b.name}`} title={b.alert ? "Bell on" : "Bell off"}
                onClick={() => update((d) => ({ schedules: d.schedules.map((x) => (x.id === s.id ? { ...x, blocks: x.blocks.map((y) => (y.id === b.id ? { ...y, alert: !y.alert } : y)) } : x)) }))}>
                <Icon name={b.alert ? "bell" : "bellOff"} />
              </button>
            </li>
          ))}
        </ol>
        <div className="stack no-print">
          <section className="card">
            <h2>Use it on</h2>
            <div className="day-chips">
              {[1, 2, 3, 4, 5, 6, 0].map((i) => <button key={i} aria-pressed={data.week[i].plan === s.id} aria-label={FULL[i]} onClick={() => toggleDay(i)}>{SHORT[i]}</button>)}
            </div>
            {data.rotation.on && (
              <div className="day-chips">
                {LETTERS.slice(0, data.rotation.days).map((l) => (
                  <button key={l} aria-pressed={data.rotation.plans[l] === s.id}
                    onClick={() => updateWithUndo(data.rotation.plans[l] === s.id ? `${l} days cleared` : `${l} days now use ${s.name}`, (d) => ({ rotation: { ...d.rotation, plans: { ...d.rotation.plans, [l]: d.rotation.plans[l] === s.id ? null : s.id } } }))}>{l} day</button>
                ))}
              </div>
            )}
            <p className="dim">For A/B days and days off, use the <a href="#/calendar">calendar</a>.</p>
          </section>
          <section className="card actions">
            <button className="btn plain" onClick={() => print("mine")}><Icon name="print" />{mine ? "Print my copy" : "Print"}</button>
            {mine && <button className="btn plain" onClick={() => print("class")}><Icon name="print" />Print student copy</button>}
            <button className="btn plain" onClick={copy}><Icon name="copy" />Duplicate</button>
            <button className="btn plain warn" onClick={() => { deleteSchedule(s.id); go("/schedules"); }}><Icon name="trash" />Delete</button>
            {!canPrint() && <p className="dim">Print opens a menu. Scroll down in it and tap <b>Print</b>.</p>}
          </section>
        </div>
      </div>
      {sharing && <ShareSheet s={s} onClose={() => setSharing(false)} />}
      <PrintSheet s={printed === "mine" ? s : forClass} h24={h24} link={link} />
    </main>
  );
}
