import { useEffect, useState } from "react";
import { mainOf } from "../engine/duty";
import { planFor, studentPlan } from "../engine/resolve";
import { formatTime, isoOf, minutesNow } from "../engine/time";
import { go } from "../router";
import { useData } from "../store";
import { Icon, paper, useNow } from "../ui/bits";
import { AppleClock } from "../ui/clock";
import { Duty, describeNow } from "./Today";

/** For the projector: readable from the back row, and it keeps the screen awake. */
export function Board() {
  const data = useData();
  const now = useNow();
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined;
    let gone = false;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => {});
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    let t = 0;
    const stir = () => { setQuiet(false); clearTimeout(t); t = window.setTimeout(() => setQuiet(true), 4000); };
    stir();
    const events = ["pointermove", "pointerdown", "keydown"];
    events.forEach((e) => window.addEventListener(e, stir));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !document.fullscreenElement && !document.querySelector("dialog[open]") && go("/today");
    window.addEventListener("keydown", esc);
    return () => {
      gone = true;
      void lock?.release();
      clearTimeout(t);
      document.removeEventListener("visibilitychange", hold);
      events.forEach((e) => window.removeEventListener(e, stir));
      window.removeEventListener("keydown", esc);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);
  const plan = studentPlan(planFor(data, isoOf(now)));
  const n = describeNow(data, plan, now, true);
  const rest = mainOf(plan.blocks).filter((b) => b.start > minutesNow(now) && (n.kicker === "Now" || b !== n.next)).slice(0, 4);
  return (
    <main className={`board${quiet ? " quiet" : ""}`} style={paper(n.color)}>
      <div className="board-clock"><AppleClock now={now} duty={n.duties[0]} until={n.until} color={n.color === "#A9DDFF" && n.next ? n.next.color : n.color} /></div>
      <div className="board-words">
        {n.kicker && <p className="kicker">{n.kicker}</p>}
        <h1>{n.name}</h1>
        {n.left && <p className="count" role="timer">{n.left}</p>}
        <p className="board-after">{n.after}</p>
        {n.also.map((b) => <p key={b.id} className="board-after">Also: {b.name}, until {formatTime(b.end, data.settings.clock24)}</p>)}
        {n.duties.map((b) => <Duty key={b.id} b={b} m={minutesNow(now)} />)}
      </div>
      {rest.length > 0 && <ol className="board-next">{rest.map((b) => <li key={b.id}><i className="dot" style={{ background: b.color }} /><span>{formatTime(b.start, data.settings.clock24, false)}</span><b>{b.name}</b></li>)}</ol>}
      <div className="board-tools">
        {document.fullscreenEnabled && <button className="btn" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}><Icon name="board" />Full screen</button>}
        <button className="btn" onClick={() => go("/today")}><Icon name="x" />Close</button>
      </div>
    </main>
  );
}
