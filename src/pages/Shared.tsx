import { lazy, Suspense, useEffect, useState } from "react";
import { formatDuration, formatRange, formatTime, minutesNow } from "../../app/src/engine/time";
import type { Schedule } from "../../app/src/engine/types";
import { Layout } from "../ui/Layout";

const PrintSheet = lazy(() => import("../../app/src/ui/PrintSheet").then((m) => ({ default: m.PrintSheet })));

/** What a shared link opens. The link holds the whole schedule, so this page needs no server. */
export default function Shared() {
  const [state, setState] = useState<{ s?: Schedule; error?: string }>({});
  const [now, setNow] = useState(-1);
  useEffect(() => {
    void import("../../app/src/engine/share").then(({ decodeShare }) => {
      if (!location.search.includes("data=")) return setState({ error: "This link has no schedule in it. Ask for it to be sent again." });
      try {
        const s = decodeShare(location.href);
        setState({ s });
        document.title = `${s.name} | iSchedulEDU`;
      } catch (e) {
        setState({ error: (e as Error).message });
      }
    }).catch(() => setState({ error: "This page didn't load all the way. Check your connection and open the link again." }));
    // Someone reading ahead on a weekend doesn't want a countdown.
    const tick = () => { const d = new Date(); setNow(d.getDay() % 6 ? minutesNow(d) : -1); };
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  const { s, error } = state;
  return (
    <Layout path="/import/">
      <div className="wrap shared">
        {error ? (
          <>
            <h1>That schedule couldn't be opened</h1>
            <p className="lead">{error}</p>
            <div className="buttons"><a className="btn primary" href="/app/#/import">Scan a code or open a file</a><a className="btn" href="/">What is iSchedulEDU?</a></div>
          </>
        ) : !s ? <p className="lead" role="status">Opening the schedule…</p> : (
          <>
            <header>
              <h1>{s.name}</h1>
              <p className="lead">{formatTime(Math.min(...s.blocks.map((b) => b.start)))} to {formatTime(Math.max(...s.blocks.map((b) => b.end)))}</p>
            </header>
            <ol className="plan">
              {s.blocks.map((b) => {
                const live = now >= b.start && now < b.end;
                return (
                  <li key={b.id} aria-current={live ? "time" : undefined}>
                    <i style={{ background: b.color }} />
                    <div><b>{b.name}</b><span>{formatRange(b.start, b.end)}</span></div>
                    <em>{live ? `${Math.ceil(b.end - now)} min left` : formatDuration(b.end - b.start)}</em>
                  </li>
                );
              })}
            </ol>
            <div className="buttons">
              <a className="btn primary" href={`/app/#/import${location.search}`}>Add to my schedules</a>
              <button type="button" className="btn" onClick={() => window.print()}>Print</button>
            </div>
            <p className="small">Adding it is optional. It saves this schedule to iSchedulEDU on your device, free and with no account, so it can count down each class and ring at the end.</p>
            <Suspense><PrintSheet s={s} h24={false} link={`${location.origin}/import${location.search}`} /></Suspense>
          </>
        )}
      </div>
    </Layout>
  );
}
