import { useEffect, useState } from "react";
import { go, useRoute } from "../../app/src/router";
import { useData } from "../../app/src/store";
import { Icon, type IconName } from "../../app/src/ui/bits";
import { AskHost } from "../../app/src/ui/dialogs";
import { Toasts } from "../../app/src/ui/toasts";
import type { Over } from "./engine/pile";
import { useOver } from "./over";
import { setSample, useMaybeSchool, useSample, useSaveFailed } from "./store";
import { Classes } from "./screens/Classes";
import { Day } from "./screens/Day";
import { Duties } from "./screens/Duties";
import { Guide } from "./screens/Guide";
import { Hand } from "./screens/Hand";
import { More } from "./screens/More";
import { Now } from "./screens/Now";
import { OpenCopy } from "./screens/OpenCopy";
import { Schedule } from "./screens/Schedule";
import { Special } from "./screens/Special";
import { Spreadsheet } from "./screens/Spreadsheet";
import { Start } from "./screens/Start";
import { Teachers } from "./screens/Teachers";
import { SchoolLogo } from "./ui/logo";

const NAV: [string, IconName, string][] = [["/day", "today", "The day"], ["/classes", "list", "Classes"], ["/teachers", "people", "Teachers"], ["/schedule", "grid", "Schedule"], ["/hand", "share", "Hand out"]];
/** Pages that belong to one of the five. */
const UNDER: Record<string, string> = { special: "/day", duties: "/schedule" };

function Screen({ route }: { route: string }) {
  const school = useMaybeSchool();
  const [path, query = ""] = route.split(/\?(.*)/s);
  const [, a, b] = path.split("/");
  if (a === "open") return <OpenCopy query={query} />;
  if (a === "sheet") return <Spreadsheet />;
  if (!school) return <Start />;
  if (a === "day") return <Day at={b} />;
  if (a === "special") return <Special />;
  if (a === "classes") return <Classes />;
  if (a === "teachers") return <Teachers />;
  if (a === "schedule") return <Schedule />;
  if (a === "duties") return <Duties />;
  if (a === "hand") return <Hand />;
  return <Start />;
}

export function App() {
  const route = useRoute();
  const { top, pile, visit, startFresh, press } = useOver(route);
  const school = useMaybeSchool();
  const sample = useSample();
  const failed = useSaveFailed();
  const { theme } = useData().settings;
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  const first = route.split(/[/?]/)[1];
  const at = UNDER[first] ?? `/${first}`;
  const title = NAV.find(([to]) => to === at)?.[2] ?? { guide: "Guide", now: "Right now", sheet: "Spreadsheet" }[first];
  useEffect(() => { document.title = [title, "iSchedulEDU School"].filter(Boolean).join(" | "); }, [title]);
  /** Opens over the page, and closes again from the same button. */
  const flip = (to: Over, icon: IconName, label: string, close: string) => <a className="side" href={`#${to}`} onClick={press(to)} aria-label={top === to ? close : undefined} aria-current={top === to ? "page" : undefined}><Icon name={icon} size={24} /><span>{label}</span></a>;
  return (
    <>
      <div className={`shell school${school ? "" : " bare"}`}>
        <nav className="nav" aria-label="Main">
          <a className="brand" href="#/start" aria-label="Home"><SchoolLogo /><span>iSchedul<b>EDU</b><small>{school?.name.trim() || "School"}</small></span></a>
          {school && NAV.map(([to, icon, label]) => <a key={to} href={`#${to}`} aria-current={at === to ? "page" : undefined}><Icon name={icon} size={24} />{label}</a>)}
          <hr />
          {flip("/guide", "help", "Guide", "Close the guide")}
          {school && flip("/now", "bell", "Right now", "Close Right now")}
          {school && <button className="side" onClick={() => setMore(true)}><Icon name="gear" size={24} /><span>More</span></button>}
        </nav>
        <div className="content">
          {sample && <aside className="banner" aria-label="Sample"><span>This is a sample school. The names are made up, and nothing here is saved.</span><button className="btn small" onClick={() => { setSample(false); go("/start"); }}>Leave the sample</button></aside>}
          {failed && <aside className="banner bad" aria-label="Problem"><span>This browser isn't letting the page save. Leave private browsing or free up space, or save a backup from More.</span></aside>}
          <div hidden={pile.length > 1}><Screen key={visit} route={pile[0]} /></div>
          {pile.includes("/now") && <div hidden={top !== "/now"}>{school ? <Now /> : <Start />}</div>}
          {pile.includes("/guide") && <div hidden={top !== "/guide"}><Guide onGo={startFresh} /></div>}
        </div>
      </div>
      {more && school && <More onClose={() => setMore(false)} />}
      <AskHost />
      <Toasts />
    </>
  );
}
