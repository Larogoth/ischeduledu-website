import { bellsFor } from "../engine/bells";
import { momentAt, planFor, rotationLetters, studentPlan, type DayPlan } from "../engine/resolve";
import { addDays, dateOf, dayName, formatTime, isoOf, longDate, minutesNow, weekday } from "../engine/time";
import type { Block, Data, ISODate } from "../engine/types";
import { soundReady, unlockSound } from "../ring";
import { go } from "../router";
import { setDemo, update, useData, useDemo } from "../store";
import { Choice, Icon, SchedulePick, paper, useNow } from "../ui/bits";
import { AppleClock, Logo } from "../ui/clock";
import { Timeline } from "../ui/timeline";
import { ChangeDay } from "./ChangeDay";
import { NewSheet } from "./Library";
import { useState } from "react";

export const countdown = (secs: number) => {
  const s = Math.max(0, Math.ceil(secs));
  const pad = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

export const whyThisPlan = (p: DayPlan) =>
  p.source === "change" ? "Changed for this day only"
  : p.source === "swap" ? "Swapped in for this day only"
  : p.source === "rotation" ? `Your ${p.letter} day`
  : p.source === "week" ? `Every ${dayName(p.iso)}` : "";

export interface NowInfo {
  color: string;
  kicker: string;
  name: string;
  until: number | null;
  left: string | null;
  after: string;
  next: Block | null;
  also: Block[];
  /** What's going on during the class. */
  duties: Block[];
}

/** The words and numbers for this very second. Shared by Today and the classroom display. */
export function describeNow(data: Data, day: DayPlan, now: Date, students = false): NowInfo {
  const seen = (p: DayPlan) => (students ? studentPlan(p) : p);
  const plan = seen(day);
  const m = minutesNow(now);
  const h24 = data.settings.clock24;
  const at = momentAt(plan.blocks, m);
  const base = { color: "#A9DDFF", also: [] as Block[], duties: at.duties, next: at.next, until: null, left: null };
  if (at.phase === "class") {
    const b = at.now[0];
    return { ...base, color: b.color, kicker: "Now", name: b.name, until: b.end, left: countdown((b.end - m) * 60), after: `left, ends at ${formatTime(b.end, h24)}`, also: at.now.slice(1) };
  }
  if (at.next) {
    const b = at.next;
    return { ...base, kicker: at.phase === "before" ? "First up" : "Up next", name: b.name, until: b.start, left: countdown((b.start - m) * 60), after: `until it starts at ${formatTime(b.start, h24)}` };
  }
  let after = "";
  const letters = rotationLetters(data.rotation, data.daysOff);
  for (let i = 1; i <= 21 && !after; i++) {
    const p = seen(planFor(data, addDays(plan.iso, i), letters));
    if (p.blocks.length) {
      const day = i === 1 ? "Tomorrow" : i < 7 ? dayName(p.iso) : longDate(p.iso);
      after = `${day}${p.letter ? ` is ${p.letter === "A" || p.letter === "E" || p.letter === "F" || p.letter === "H" ? "an" : "a"} ${p.letter} day and` : ""} starts at ${formatTime(p.blocks[0].start, h24)} with ${p.blocks[0].name}.`;
    }
  }
  return { ...base, kicker: "", name: plan.off ? plan.title : at.phase === "after" ? "That's the day" : "Nothing scheduled", after };
}

export const Duty = ({ b, m }: { b: Block; m: number }) => {
  const { clock24 } = useData().settings;
  return (
    <p className="duty-now"><i style={{ background: b.color }} /><b>{b.name}</b>
      <span><strong>{countdown((b.end - m) * 60)}</strong> left, ends at {formatTime(b.end, clock24)}</span></p>
  );
};

function Hero({ plan, now }: { plan: DayPlan; now: Date }) {
  const data = useData();
  const n = describeNow(data, plan, now);
  const m = minutesNow(now);
  const bells = bellsFor(plan, data.settings).filter((b) => b.at > m);
  return (
    <section className="hero" style={paper(n.color)} aria-label="Right now">
      <div className="hero-words">
        {n.kicker && <p className="kicker">{n.kicker}</p>}
        <h2>{n.name}</h2>
        {n.left && <p className="count" role="timer" style={{ "--chars": n.left.length } as React.CSSProperties}>{n.left}</p>}
        <p className="hero-after">{n.after}</p>
        {n.also.map((b) => <p key={b.id} className="hero-after">Also now: {b.name}, until {formatTime(b.end, data.settings.clock24)}</p>)}
        {n.duties.map((b) => <Duty key={b.id} b={b} m={m} />)}
        {n.kicker === "Now" && <p className="hero-next">{n.next ? <>Next: <b>{n.next.name}</b> at {formatTime(n.next.start, data.settings.clock24)}</> : "Last one today"}</p>}
      </div>
      <AppleClock now={now} duty={n.duties[0]} until={n.until} color={n.color === "#A9DDFF" && n.next ? n.next.color : n.color} />
      <div className="hero-foot">
        {bells.length > 0 && (!soundReady() && data.settings.sound !== "none"
          ? <button className="btn ghost" onClick={unlockSound}><Icon name="bell" />Allow bell sounds</button>
          : <span className="bell-line"><Icon name="bell" size={18} />Next bell {formatTime(bells[0].at, data.settings.clock24)}</span>)}
        {plan.blocks.length > 0 && bells.length === 0 && m < Math.max(...plan.blocks.map((b) => b.end)) &&
          <span className="bell-line"><Icon name="bellOff" size={18} />No more bells today</span>}
        <button className="btn ghost" onClick={() => go("/board")}><Icon name="board" />Classroom display</button>
      </div>
    </section>
  );
}

function Welcome() {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <main className="page welcome">
        <Logo size={132} />
        <h1>Your school day, on the clock</h1>
        <p>Make equal classes or enter your own bell times. iSchedulEDU counts down each class and rings at the end.</p>
        <div className="stack">
          <button className="btn primary big" onClick={() => setAdding(true)}>Set up my day</button>
          <button className="btn big" onClick={() => go("/import")}><Icon name="camera" />Import a schedule</button>
          <button className="btn plain" onClick={() => setDemo(true)}>Look around with a sample day</button>
        </div>
        <p className="fine">Free, works offline, and your schedules stay on this device.</p>
      </main>
      {adding && <NewSheet onClose={() => setAdding(false)} />}
    </>
  );
}

export function Today({ iso: given }: { iso?: ISODate }) {
  const data = useData();
  const demo = useDemo();
  const now = useNow();
  const [changing, setChanging] = useState(false);
  const today = isoOf(now);
  const iso = given ?? today; // with no date in the address, midnight rolls straight over
  const isToday = iso === today;
  if (!data.schedules.length && !demo) return <Welcome />;

  const letters = rotationLetters(data.rotation, data.daysOff);
  const plan = planFor(data, iso, letters);
  const week = data.settings.view === "week";
  const open = (d: ISODate) => go(d === today ? "/today" : `/today/${d}`);
  const step = (n: number) => open(addDays(iso, week ? n * 7 : n));
  const sunday = addDays(iso, -weekday(iso));
  const days = Array.from({ length: 7 }, (_, i) => planFor(data, addDays(sunday, i), letters))
    .filter((p) => weekday(p.iso) % 6 !== 0 || p.blocks.length || p.iso === today);

  const short = (d: ISODate) => dateOf(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });

  return (
    <main className="page">
      <header className="page-head day-head">
        <div>
          <h1>{week ? `${short(days[0].iso)} – ${short(days[days.length - 1].iso)}` : dayName(iso)}</h1>
          <p>
            {!week && dateOf(iso).toLocaleDateString(undefined, { month: "long", day: "numeric" })}
            {!week && plan.letter && <span className="letter" data-letter={plan.letter}>{plan.letter} day</span>}
          </p>
        </div>
        <div className="head-tools">
          {!isToday && <button className="btn small" onClick={() => open(today)}>Go to today</button>}
          <div className="stepper">
            <button className="icon-btn" aria-label={week ? "Week before" : "Day before"} onClick={() => step(-1)}><Icon name="left" /></button>
            <button className="icon-btn" aria-label={week ? "Week after" : "Day after"} onClick={() => step(1)}><Icon name="right" /></button>
          </div>
          <Choice label="View" value={data.settings.view} options={[["day", "Day"], ["week", "Week"]]}
            onChange={(view) => update((d) => ({ settings: { ...d.settings, view } }))} />
        </div>
      </header>

      {week ? (
        days.some((d) => d.blocks.length) ? (
          <div className="card flush scroll-x">
            <Timeline compact lanes={days.map((p) => ({
              iso: p.iso, blocks: p.blocks, now: p.iso === today ? minutesNow(now) : undefined, off: p.off ? p.title : undefined,
              head: (
                <button className={`lane-head${p.iso === today ? " on" : ""}`} onClick={() => { update((d) => ({ settings: { ...d.settings, view: "day" } })); open(p.iso); }}>
                  <b>{dayName(p.iso, "short")}</b> {dateOf(p.iso).getDate()}
                  <small>{p.letter ? `${p.letter} day` : p.source === "change" ? "Changed" : " "}</small>
                </button>
              ),
            }))} />
          </div>
        ) : <p className="empty">No classes this week.</p>
      ) : (
        <div className={isToday ? "today-grid" : "day-only"}>
          {isToday && <Hero plan={plan} now={now} />}
          <section className="day" aria-label="Schedule for the day">
            <div className="day-bar">
              <div><h2>{plan.title || "No schedule"}</h2><p>{plan.source === "change" ? data.changes[iso]?.note || whyThisPlan(plan) : whyThisPlan(plan)}</p></div>
              {(plan.blocks.length > 0 || plan.off) && <button className="btn" onClick={() => setChanging(true)}><Icon name="swap" />{isToday ? "Change today" : "Change this day"}</button>}
            </div>
            {plan.blocks.length > 0
              ? <div className="card flush"><Timeline lanes={[{ iso, blocks: plan.blocks, now: isToday ? minutesNow(now) : undefined }]} /></div>
              : plan.off ? <p className="empty">{plan.title}: no classes and no bells.</p>
              : (
                <div className="empty">
                  <p>Nothing is planned for {isToday ? "today" : longDate(iso)}.</p>
                  <SchedulePick label="Use a schedule on this day" none="Use a schedule just for this day" value={null}
                    onChange={(id) => id && update((d) => ({ swaps: { ...d.swaps, [iso]: id } }))} />
                  <button className="btn" onClick={() => go("/calendar")}>Plan the whole week</button>
                </div>
              )}
          </section>
        </div>
      )}
      {changing && <ChangeDay iso={iso} onClose={() => setChanging(false)} />}
    </main>
  );
}
