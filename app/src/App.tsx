import { useEffect, useRef } from "react";
import { MOVED } from "./engine/defaults";
import { formatTime } from "./engine/time";
import { stopRinging, useRinging } from "./ring";
import { go, replace, useRoute } from "./router";
import { dismissToast, setDemo, toast, useData, useDemo, useSaveFailed, useToasts } from "./store";
import { Board } from "./screens/Board";
import { Builder } from "./screens/Builder";
import { Calendar } from "./screens/Calendar";
import { EditDay, EditSchedule } from "./screens/Editor";
import { Help } from "./screens/Help";
import { Import } from "./screens/Import";
import { Library, SchedulePage } from "./screens/Library";
import { Settings } from "./screens/Settings";
import { Today } from "./screens/Today";
import { Icon, type IconName } from "./ui/bits";
import { Logo } from "./ui/clock";
import { AskHost } from "./ui/dialogs";
import { LiveTitle, NavNow } from "./ui/live";

const NAV: [string, IconName, string][] = [["/today", "today", "Today"], ["/calendar", "calendar", "Calendar"], ["/schedules", "list", "Schedules"], ["/settings", "gear", "Settings"]];
const IS_DATE = /^\d{4}-\d{2}-\d{2}$/;

function Screen({ route }: { route: string }) {
  const { schedules } = useData();
  const [path, query = ""] = route.split(/\?(.*)/s);
  const [, a, b, c] = path.split("/");
  const known = schedules.find((s) => s.id === b);
  if (a === "today") return <Today iso={IS_DATE.test(b ?? "") ? b : undefined} />;
  if (a === "day" && IS_DATE.test(b ?? "")) return <EditDay key={b} iso={b} />;
  if (a === "calendar") return <Calendar />;
  if (a === "new") return <Library key="new" startNew />;
  if (a === "build") return <Builder />;
  if (a === "import") return <Import query={query} />;
  if (a === "settings") return <Settings />;
  if (a === "help") return <Help />;
  if (a === "schedules" && b === "new") return <EditSchedule key="new" />;
  if (a === "schedules" && known) return c === "edit" ? <EditSchedule key={known.id} s={known} /> : <SchedulePage s={known} />;
  return <Library />;
}

function Ringing() {
  const b = useRinging();
  const { clock24 } = useData().settings;
  const ref = useRef<HTMLDialogElement>(null);
  const show = b?.kind === "end";
  useEffect(() => {
    if (b && b.kind !== "end") toast(`${b.title}. ${b.body}`, undefined, false, 20_000);
  }, [b]);
  useEffect(() => {
    if (show && !ref.current?.open) ref.current?.showModal();
  }, [show, b]);
  if (!show) return null;
  return (
    <dialog ref={ref} className="ringing" role="alertdialog" aria-label={b.title} onCancel={(e) => { e.preventDefault(); stopRinging(); }}>
      <div className="ring-in">
        <div className="shake"><Logo size={170} /></div>
        <p className="kicker">{formatTime(b.at, clock24)}</p>
        <h2>{b.title}</h2>
        <p>{b.body}</p>
        <button className="btn primary big" autoFocus onClick={stopRinging}>Stop</button>
      </div>
    </dialog>
  );
}

function Toasts() {
  return (
    <div className="toasts" role="status">
      {useToasts().map((t) => (
        <div key={t.id} className="toast">
          <span>{t.text}</span>
          {t.action && <button onClick={() => { dismissToast(t.id); t.action!.run(); }}>{t.action.label}</button>}
          {t.sticky && <button className="icon-btn" aria-label="Later" onClick={() => dismissToast(t.id)}><Icon name="x" size={18} /></button>}
        </div>
      ))}
    </div>
  );
}

export function App() {
  const route = useRoute();
  const { settings, changes } = useData();
  const demo = useDemo();
  const moved = Object.values(changes).some((c) => c.note === MOVED);
  const failed = useSaveFailed();
  useEffect(() => {
    if (settings.theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);
  const board = route.startsWith("/board");
  const at = route.startsWith("/day") ? "/today" : /^\/(new|build|import)/.test(route) ? "/schedules" : route.startsWith("/help") ? "/settings" : route;
  return (
    <>
      {board ? <Board /> : (
        <div className="shell">
          <nav className="nav" aria-label="Main">
            <a className="brand" href="#/today" aria-label="iSchedulEDU, today"><Logo /><span>iSchedul<b>EDU</b></span></a>
            {NAV.map(([to, icon, label]) => <a key={to} href={`#${to}`} aria-current={at.startsWith(to) ? "page" : undefined}><Icon name={icon} size={24} />{label}</a>)}
            {route !== "/today" && <NavNow />}
          </nav>
          <div className="content">
            {demo && <aside className="banner" aria-label="Sample"><span>This is a sample. {moved && "School is out, so it's moved to this hour to show you the countdown. "}Nothing here is saved.</span><button className="btn small" onClick={() => { setDemo(false); go("/new"); }}>Set up mine</button><button className="btn small plain" onClick={() => { setDemo(false); replace("/today"); }}>Leave sample</button></aside>}
            {failed && <aside className="banner bad" aria-label="Problem"><span>This browser isn't letting the app save. Leave private browsing or free up space, or your changes will be lost.</span></aside>}
            <Screen route={route} />
          </div>
        </div>
      )}
      <LiveTitle students={board} />
      <AskHost />
      <Ringing />
      <Toasts />
    </>
  );
}
