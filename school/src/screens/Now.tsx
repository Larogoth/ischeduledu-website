import { useEffect, useMemo, useState } from "react";
import { formatTime, isoOf, longDate, minutesNow } from "../../../app/src/engine/time";
import { useData } from "../../../app/src/store";
import { Choice, Icon, plural, useNow } from "../../../app/src/ui/bits";
import { gradeColor } from "../engine/days";
import { nowIn } from "../engine/hand";
import { onDay } from "../engine/special";
import { shortDays, type School } from "../engine/types";
import { useSchool } from "../store";

const KEY = "ischeduledu:school-now";
interface Today { date: string; /** Which day of the cycle, for A/B days. */ day: number; /** A delay or early release. */ special: string }
const saved = (date: string): Today => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? ""); if (x.date === date) return { date, day: +x.day || 0, special: String(x.special ?? "") }; } catch { /* a new day */ } return { date, day: 0, special: "" }; };

/** What each set of bells is doing: "2nd, 12 minutes left". */
function says(s: School, t: number, h24: boolean) {
  return s.bells.filter((b) => s.grades.some((g) => g.bell === b.id) || s.bells.length === 1).map((b) => {
    const x = b.slots.find((y) => t < y.end);
    if (!x) return { name: b.name, text: "school's out" };
    if (t >= x.start) return { name: b.name, text: `${x.name}, ${plural(Math.ceil(x.end - t), "minute")} left` };
    const first = x === b.slots[0];
    return { name: b.name, text: first && x.start - t > 60 ? `school starts at ${formatTime(x.start, h24)}` : `${first ? "before school" : "between classes"}, ${x.name} starts in ${plural(Math.ceil(x.start - t), "minute")}` };
  });
}

/** For the office or a hallway screen: where every class is at this minute. */
export function Now() {
  const s = useSchool();
  const { clock24 } = useData().settings;
  const now = useNow(), date = isoOf(now);
  const [today, setToday] = useState(() => saved(date));
  const [look, setLook] = useState<number | null>(null);
  const [day, setDay] = useState<number | null>(null);
  const [find, setFind] = useState("");
  const [full, setFull] = useState(false);
  const pick = (p: Partial<Today>) => { const x = { ...(today.date === date ? today : { date, day: 0, special: "" }), ...p }; setToday(x); try { localStorage.setItem(KEY, JSON.stringify(x)); } catch { /* only for today anyway */ } };
  useEffect(() => { if (today.date !== date) setToday(saved(date)); }, [today, date]);
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined, gone = false;
    const hold = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => {}); };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { gone = true; void lock?.release(); document.removeEventListener("visibilitychange", hold); };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("full", full);
    const left = () => { if (!document.fullscreenElement) setFull(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("fullscreenchange", left);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("fullscreenchange", left); window.removeEventListener("keydown", esc); document.documentElement.classList.remove("full"); };
  }, [full]);
  const flip = () => { const on = !full; setFull(on); if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) void document.exitFullscreen(); };

  const special = s.specialDays.find((d) => d.id === today.special);
  const world = useMemo(() => (special ? onDay(s, special) : s), [s, special]);
  const weekday = now.getDay();
  const closed = s.cycle !== "letters" && weekday % 6 === 0;
  const live = look === null && day === null;
  const at = Math.min(day ?? (s.cycle === "week" ? (closed ? 0 : weekday - 1) : s.cycle === "letters" ? today.day : 0), s.days - 1);
  const t = look ?? Math.floor(minutesNow(now));
  const first = Math.min(...world.bells.map((b) => b.slots[0].start)), last = Math.max(...world.bells.map((b) => b.slots[b.slots.length - 1].end));
  const { classes, free } = useMemo(() => (live && closed ? { classes: [], free: [] } : nowIn(world, at, t)), [world, at, t, live, closed]);
  const inside = t >= first && t < last && !(live && closed);
  const q = find.trim().toLowerCase();
  return (
    <main className="page now-page">
      <header className="page-head"><h1>Right now</h1><div className="head-tools">
        <button className="btn" onClick={flip}><Icon name={full ? "x" : "board"} />{full ? "Close" : "Full screen"}</button>
      </div></header>
      <section className="now-clock">
        <b>{formatTime(t, clock24)}</b>
        <div>{live && closed ? <p>No school today.</p> : says(world, t, clock24).map((x) => <p key={x.name}>{s.bells.length > 1 && <strong>{x.name}: </strong>}{x.text[0].toUpperCase() + x.text.slice(1)}</p>)}
          {special && <p>{special.name}</p>}<p className="when">{live ? longDate(date) : `Looking at ${day !== null || look !== null ? `${s.days > 1 ? `${shortDays(s)[at]}, ` : ""}${formatTime(t, clock24)}` : ""}`}</p></div>
        <input type="range" min={first} max={last - 1} value={Math.min(last - 1, Math.max(first, t))} aria-label="Look at another time" aria-valuetext={formatTime(t, clock24)} onChange={(e) => { setLook(+e.target.value); if (closed && day === null) setDay(0); }} />
      </section>
      <div className="now-tools">
        <label className="search"><Icon name="search" /><input type="search" value={find} placeholder="Find a class, teacher or room" aria-label="Find a class, teacher or room" onChange={(e) => setFind(e.target.value)} /></label>
        {!live && <button className="btn primary" onClick={() => { setLook(null); setDay(null); }}>Back to now</button>}
        {s.days > 1 && <Choice label={s.cycle === "letters" ? "Today is" : "Day"} value={live && closed ? -1 : at} onChange={(d) => { if (s.cycle === "letters") pick({ day: d }); else { setDay(d); if (closed && look === null) setLook(first + 90); } }} options={shortDays(s).map((d, i) => [i, s.cycle === "letters" ? `${d} day` : d])} />}
        {s.specialDays.length > 0 && <select aria-label="Kind of day" value={special?.id ?? ""} onChange={(e) => pick({ special: e.target.value })}><option value="">Normal day</option>{s.specialDays.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}
      </div>
      {inside && <ul className="tiles">{classes.map(({ group, part, room }) => {
        const where = !part ? "Hallway" : part.kind === "lunch" ? "Cafeteria" : part.kind === "fixed" ? "Homeroom class" : room;
        const hit = !q || `${group.name} ${part?.name ?? ""} ${part?.who ?? ""} ${where}`.toLowerCase().includes(q);
        const on = part?.kind === "class";
        return <li key={group.id} className={`tile${on ? "" : " off"}${q ? (hit ? " hit" : " miss") : ""}`} style={on ? { background: gradeColor(s, group.grade) } : undefined}><b>{group.name}</b><span>{part ? part.name : "Changing classes"}<small>{[part?.who.replace(" and ", ", "), where].filter(Boolean).join(", ")}</small></span></li>;
      })}</ul>}
      {inside && q && !classes.some(({ group, part, room }) => `${group.name} ${part?.name ?? ""} ${part?.who ?? ""} ${room}`.toLowerCase().includes(q)) && <p className="dim">Nothing matches that right now.</p>}
      {inside && <section className="card stack"><h2>{free.length ? `${plural(free.length, "teacher")} on planning and could help` : "Nobody is on planning right now"}</h2>{free.length > 0 && <ul className="free-list">{free.map((x) => <li key={x.id}>{x.name}{x.room && <small>{/^\d/.test(x.room) ? `Room ${x.room}` : x.room}</small>}</li>)}</ul>}</section>}
      {!inside && !(live && closed) && <p className="empty">{t < first ? "School hasn't started." : "School's out."} Drag the slider to look at another time.</p>}
      {live && closed && <p className="empty">It's the weekend. Drag the slider to look at a school day.</p>}
    </main>
  );
}
