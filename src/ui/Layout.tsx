import type { ReactNode } from "react";
import { Logo } from "../../app/src/ui/clock";
import { EMAIL, SCHOOL, SOCIAL } from "../links";
import { CoffeeButton, OpenApp } from "./bits";

const NAV: [string, string][] = [["How it works", "/features/"], ["Guides", "/blog/"], ["Questions", "/faq/"], ["About", "/about/"]];

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  // Pages about the school schedule maker open that, not the teachers' app.
  const school = path.startsWith("/master-schedule");
  const links = NAV.map(([t, to]) => <a key={to} href={to} aria-current={path === to ? "page" : undefined}>{t}</a>);
  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="top">
        <div className="wrap">
          <a className="brand" href="/" aria-label="iSchedulEDU home"><Logo size={38} /><span>iSchedul<b>EDU</b></span></a>
          <nav aria-label="Main">{links}</nav>
          <details className="menu"><summary>Menu</summary><nav aria-label="Menu">{links}</nav></details>
          {school ? <a className="btn primary" href={SCHOOL}><span>Open <span className="wide-only">the schedule </span>maker</span></a> : <OpenApp />}
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="wrap">
          <div>
            <a className="brand" href="/" aria-label="iSchedulEDU home"><Logo size={38} /><span>iSchedul<b>EDU</b></span></a>
            <p>Made by a teacher, for teachers.</p>
            <CoffeeButton />
            {/* PeerPush looks for this link on the home page. Without it, the listing there stops being verified. */}
            {path === "/" && (
              <a className="badge" href="https://peerpush.com/p/ischeduledu" target="_blank" rel="noopener">
                <img src="https://peerpush.com/p/ischeduledu/badge.png" alt="iSchedulEDU on PeerPush" width="230" height="65" loading="lazy" />
              </a>
            )}
          </div>
          <nav aria-label="Site"><h2>Site</h2>{school && <a href={SCHOOL}>Open the schedule maker</a>}<a href="/app/">Open the {school && "teacher "}app</a>{links}<a href="/privacy-policy/">Privacy</a></nav>
          <nav aria-label="What it does"><h2>What it does</h2>
            <a href="/emergency-scheduling/">Two-hour delay schedules</a><a href="/classroom-display/">Classroom timer</a><a href="/equal-time-planning/">Equal time for every class</a><a href="/shareable-plans/">Sharing with a sub</a><a href="/master-schedule/">Master schedules for schools</a>
          </nav>
          <nav aria-label="Contact"><h2>Say hello</h2><a href={`mailto:${EMAIL}`}>Email me</a>{SOCIAL.map(([t, to]) => <a key={t} href={to} target="_blank" rel="noopener">{t}</a>)}</nav>
        </div>
      </footer>
    </>
  );
}

/** The frame for every page that is mostly reading. */
export function Article({ path, title, lead, children, next, photo, start }: {
  path: string; title: string; lead: ReactNode; children: ReactNode; next?: [string, string][]; photo?: ReactNode;
  /** What to open at the end, when it isn't the app. */
  start?: { title: string; text: string; to: string; go: string };
}) {
  return (
    <Layout path={path}>
      <article className="article">
        <header className={photo ? "with-photo" : undefined}>{photo}<div><h1>{title}</h1><p className="lead">{lead}</p></div></header>
        {children}
        <div className="after">
          <div><h2>{start?.title ?? "Ready when the day isn't"}</h2><p>{start?.text ?? "Free on any phone, tablet or computer. No account."}</p></div>
          {start ? <a className="btn primary" href={start.to}>{start.go}</a> : <OpenApp />}
        </div>
        {next && <nav className="next" aria-label="Read next"><h2>Read next</h2>{next.map(([t, to]) => <a key={to} href={to}>{t}</a>)}</nav>}
      </article>
    </Layout>
  );
}
