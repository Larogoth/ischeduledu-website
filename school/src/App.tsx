import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { go, useRoute } from "../../app/src/router";
import { useData } from "../../app/src/store";
import { Icon, type IconName } from "../../app/src/ui/bits";
import { AskHost } from "../../app/src/ui/dialogs";
import { Toasts } from "../../app/src/ui/toasts";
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
  if (a === "now") return <Now />;
  return <Start />;
}

/**
 * The guide opens over the page someone is on. That page stays as it was underneath, down to what they'd
 * pasted or picked, so pressing Guide again goes right back to it.
 */
function useGuide(route: string) {
  const open = /^\/guide\b/.test(route);
  // visit goes up when a step's own button leads to a page, so that page starts fresh.
  const [under, setUnder] = useState({ route: open ? "/start" : route, open, visit: 0, fresh: false, back: false });
  if (open !== under.open || (!open && route !== under.route)) {
    const { visit, fresh } = under;
    setUnder(open ? { ...under, open, fresh: false } : { route, open, visit: visit + (fresh ? 1 : 0), fresh: false, back: !fresh && under.open && route === under.route });
  }
  const place = useRef({ open, y: 0 });
  useLayoutEffect(() => {
    place.current.open = open;
    if (!open && under.back) window.scrollTo(0, place.current.y);
  }, [open, under.back]);
  useEffect(() => {
    const f = () => { if (!place.current.open) place.current.y = window.scrollY; };
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const press = (e: MouseEvent) => {
    if (!open || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (e.detail < 2) go(under.route); // not the second half of a double-click
  };
  return { open, under, press, startFresh: () => setUnder((u) => ({ ...u, fresh: true })) };
}

export function App() {
  const route = useRoute();
  const guide = useGuide(route);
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
  const side = (to: string, icon: IconName, label: string) => <a key={to} className="side" href={`#${to}`} aria-current={at === to ? "page" : undefined}><Icon name={icon} size={24} /><span>{label}</span></a>;
  return (
    <>
      <div className={`shell school${school ? "" : " bare"}`}>
        <nav className="nav" aria-label="Main">
          <a className="brand" href="#/start" aria-label="Home"><SchoolLogo /><span>iSchedul<b>EDU</b><small>{school?.name.trim() || "School"}</small></span></a>
          {school && NAV.map(([to, icon, label]) => <a key={to} href={`#${to}`} aria-current={at === to ? "page" : undefined}><Icon name={icon} size={24} />{label}</a>)}
          <hr />
          <a className="side" href="#/guide" onClick={guide.press} aria-label={guide.open ? "Close the guide" : undefined} aria-current={guide.open ? "page" : undefined}><Icon name="help" size={24} /><span>Guide</span></a>
          {school && side("/now", "bell", "Right now")}
          {school && <button className="side" onClick={() => setMore(true)}><Icon name="gear" size={24} /><span>More</span></button>}
        </nav>
        <div className="content">
          {sample && <aside className="banner" aria-label="Sample"><span>This is a sample school. The names are made up, and nothing here is saved.</span><button className="btn small" onClick={() => { setSample(false); go("/start"); }}>Leave the sample</button></aside>}
          {failed && <aside className="banner bad" aria-label="Problem"><span>This browser isn't letting the page save. Leave private browsing or free up space, or save a backup from More.</span></aside>}
          <div hidden={guide.open}><Screen key={guide.under.visit} route={guide.open ? guide.under.route : route} /></div>
          {guide.open && <Guide onGo={guide.startFresh} />}
        </div>
      </div>
      {more && school && <More onClose={() => setMore(false)} />}
      <AskHost />
      <Toasts />
    </>
  );
}
