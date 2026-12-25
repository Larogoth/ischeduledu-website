import { useMemo, useState } from "react";
import { shortLink } from "../../../app/src/engine/online";
import { encodeShare } from "../../../app/src/engine/share";
import { drawSheet, inFont, PAGE } from "../../../app/src/engine/sheet";
import { encodeStaff, painter, slugOf, type Person } from "../../../app/src/engine/staff";
import { formatRange, formatTime } from "../../../app/src/engine/time";
import type { Schedule } from "../../../app/src/engine/types";
import { toast, useData } from "../../../app/src/store";
import { Choice, Field, Icon, paper, plural } from "../../../app/src/ui/bits";
import { ask } from "../../../app/src/ui/dialogs";
import { Qr, copyText, fileName, shareFile, sharePages, useSheetFonts } from "../../../app/src/ui/files";
import { classDay, dutiesOf, gradeColor, teacherDay } from "../engine/days";
import { doorOf, packOf, pagesOf, personOf } from "../engine/hand";
import { BIG, LETTER, drawPoster, plainWords } from "../engine/poster";
import { review } from "../engine/review";
import { toSpreadsheet } from "../engine/table";
import { dayNames, has, shortDays, type School, type Teacher } from "../engine/types";
import { goOffline, goOnline, useLink, type Mine } from "../online";
import { useSample, useSchool } from "../store";
import { Bad, Page } from "../ui/frame";

const longLink = (staff: string) => `${location.origin}/app/#/import?${staff}`;
/** One person's own link: the short one, set to open at their name, or a long one with only them in it. */
const linkFor = (s: School, p: Person, mine: Mine | null) => (mine ? shortLink({ code: mine.code, who: slugOf(p.name) }) : longLink(encodeStaff(packOf(s, [p]))));
const canShare = "share" in navigator;

/** The link for the whole staff. A short one needs a locked copy online, so nothing goes there until it's asked for. */
function OneLink({ s, people }: { s: School; people: Person[] }) {
  const sample = useSample();
  const saved = useLink(s);
  const mine = sample ? null : saved;
  const [busy, setBusy] = useState<"" | "on" | "off">("");
  const [problem, setProblem] = useState("");
  const staff = useMemo(() => encodeStaff(packOf(s, people)), [s, people]);
  const school = s.name.trim() || "Our school";
  const run = async (what: "on" | "off", f: () => Promise<void>, done: string) => {
    setBusy(what);
    setProblem("");
    try { await f(); toast(done); } catch (e) { setProblem((e as Error).message); }
    setBusy("");
  };
  const send = (url: string) => navigator.share({ title: `${school} schedule`, text: `${school} schedule. Open it and pick your name.`, url }).catch(() => {});
  const about = <p>It has {plural(people.length, "person", "people")} in it{s.specialDays.length ? `, with your ${s.specialDays.map((d) => d.name.toLowerCase()).join(" and ")} times` : ""}. Email it or post it where your staff will see it.</p>;
  if (!mine) {
    const long = longLink(staff);
    return (
      <section className="card stack">
        <h2>One link for everyone</h2>
        {about}
        {sample ? <>
          <div className="head-tools">
            {canShare && <button className="btn primary" onClick={() => send(long)}><Icon name="share" />Send</button>}
            <button className={`btn${canShare ? "" : " primary"}`} onClick={() => copyText(long, "Link")}><Icon name="link" />Copy link</button>
          </div>
          <p className="dim">The sample's link is long because the whole schedule is inside it. Your own school gets a short one, like {location.host}/s#k7pm-2qxd.</p>
        </> : <>
          <button className="btn primary" disabled={!!busy} onClick={() => void run("on", () => goOnline(s, staff), "Your link is ready")}><Icon name="link" />{busy ? "Making it" : "Make a short link"}</button>
          {problem && <Bad>{problem}</Bad>}
          <p className="dim">This puts a copy of the schedule online. It's scrambled on this device first, and only people with the link can read it.</p>
          <p className="dim">Rather keep it offline? The long link has the whole schedule inside it, so you'd send a new one after each change. <button className="linkish" onClick={() => copyText(long, "Link")}>Copy the long link</button></p>
        </>}
      </section>
    );
  }
  const link = shortLink({ code: mine.code, who: "" });
  const old = mine.sent !== staff, aging = Date.now() - mine.at > 330 * 86_400_000;
  const off = async () => {
    if (await ask({ title: "Turn off this link?", body: "The copy online is deleted, and the link and printed codes stop working. Teachers who already added their schedule keep it. If you make a link again, it will be a different one.", yes: "Turn it off", danger: true })) void run("off", () => goOffline(mine), "The link is off");
  };
  return (
    <section className="card stack">
      <h2>One link for everyone</h2>
      <div className="short-link">
        <div className="stack">
          <p className="link-box">{location.host}/s<wbr /><span>#{mine.code}</span></p>
          <div className="head-tools">
            {canShare && <button className="btn primary" onClick={() => send(link)}><Icon name="share" />Send</button>}
            <button className={`btn${canShare ? "" : " primary"}`} onClick={() => copyText(link, "Link")}><Icon name="link" />Copy link</button>
            <button className="btn" disabled={!!busy} onClick={() => void off()}>{busy === "off" ? "Turning it off" : "Turn it off"}</button>
          </div>
        </div>
        <Qr text={link} />
      </div>
      {old || aging ? (
        <p className="note"><Icon name="warn" size={18} /><span>{!mine.sent ? "This link came with your backup, so it might show a different schedule." : old ? "You changed the schedule since you made this link." : "It's been almost a year since this link was updated."} <button className="linkish" disabled={!!busy} onClick={() => void run("on", () => goOnline(s, staff), "The link shows your new schedule")}>{busy === "on" ? "Updating it" : "Update it"}</button></span></p>
      ) : about}
      {problem && <Bad>{problem}</Bad>}
      <p className="dim">When the schedule changes, update the link here. It stays the same, and so do printed codes. Teachers open it again to get the changes.</p>
      <p className="dim">Anyone with the link can read the schedule. If nobody uses the link for a year, it's deleted.</p>
    </section>
  );
}

/** What one teacher will see, at any time of any day. */
function Look({ s, short }: { s: School; short: Mine | null }) {
  const { clock24 } = useData().settings;
  const busy = s.teachers.filter((t) => s.lessons.some((l) => l.slot && l.teachers.includes(t.id)));
  const [who, setWho] = useState("");
  const t = busy.find((x) => x.id === who) ?? busy[0];
  const [wanted, setDay] = useState(0);
  const mine = (d: number) => s.lessons.some((l) => l.slot && l.teachers.includes(t.id) && has(l.days, d));
  const day = mine(wanted) ? wanted : dayNames(s).findIndex((_, d) => mine(d));
  const parts = teacherDay(s, t, day);
  const duties = dutiesOf(s, t, day);
  const [at, setAt] = useState(2);
  const i = Math.min(at, parts.length - 1), now = parts[i], next = parts[i + 1];
  const moment = now.start + Math.min(19, Math.floor((now.end - now.start) / 2));
  const paint = painter();
  const color = (p: (typeof parts)[number]) => paint({ name: p.name, what: p.kind === "class" ? "class" : p.kind === "lunch" ? "lunch" : "quiet" });
  parts.forEach(color);
  const door = s.groups.find((g) => g.id === t.own) ?? s.groups.find((g) => parts.some((p) => p.lesson?.groups.includes(g.id)));
  return (
    <section className="card stack">
      <h2>See what they'll get</h2>
      <div className="pair">
        <Field label="Teacher"><select value={t.id} onChange={(e) => setWho(e.target.value)}>{busy.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field label="Time of day"><select value={i} onChange={(e) => setAt(+e.target.value)}>{parts.map((p, j) => <option key={j} value={j}>{formatTime(p.start + Math.min(19, Math.floor((p.end - p.start) / 2)), clock24)}, {p.name}</option>)}</select></Field>
      </div>
      {s.days > 1 && <Choice label="Day" value={day} onChange={setDay} options={shortDays(s).map((d, j) => [j, d])} />}
      <div className="split">
        <div className="stack">
          <h3>{t.name}'s iSchedulEDU</h3>
          <div className="mini-now" style={paper(color(now))}><span>Now</span><b>{now.name}</b><strong>{now.end - moment}:00</strong><span>left, ends at {formatTime(now.end, clock24)}</span>{next && <span>Next: {next.name}, {formatTime(next.start, clock24)}</span>}</div>
          <ol className="run">{parts.map((p, j) => <li key={j}><i className="dot" style={{ background: color(p) }} /><b>{p.name}</b><span>{formatRange(p.start, p.end, clock24)}</span></li>)}</ol>
          {duties.length > 0 && <p className="dim">Duties: {duties.map((d) => `${d.name}, ${formatRange(d.start, d.end, clock24)}`).join("; ")}</p>}
          <button className="btn small" onClick={() => copyText(linkFor(s, personOf(s, t), short), `${t.name}'s link`)}><Icon name="link" size={18} />{short ? `Copy ${t.name}'s own link` : `Copy a link with only ${t.name}`}</button>
        </div>
        {door && <div className="stack"><h3>Sign for {door.name}'s door</h3><ol className="run">{classDay(s, door, day).filter((p) => p.kind !== "nothing").map((p, j) => <li key={j}><i className="dot" style={{ background: p.kind === "class" ? gradeColor(s, door.grade) : "var(--line)" }} /><b>{p.name}{p.kind === "class" && <small>{p.who}</small>}</b><span>{formatRange(p.start, p.end, clock24)}</span></li>)}</ol></div>}
      </div>
    </section>
  );
}

export function Hand() {
  const s = useSchool();
  const { clock24 } = useData().settings;
  useSheetFonts();
  const [size, setSize] = useState<"letter" | "big">("letter");
  const people = useMemo(() => s.teachers.map((t) => personOf(s, t)).filter((p) => p.plans.length), [s]);
  const sample = useSample();
  const saved = useLink(s);
  const mine = sample ? null : saved;
  const bad = useMemo(() => review(s).filter((p) => p.serious).length, [s]);
  if (!people.length) return <Page title="Hand out" about="Each teacher's own day, on their own phone."><p className="empty">There's no schedule to hand out yet.<a className="btn primary" href="#/schedule">Go to Schedule</a></p></Page>;
  const school = s.name.trim() || "Our school";
  const pack = packOf(s, people);
  const paged = (title: string, list: { schedule: Schedule; link: string }[]) => {
    const plain = inFont([title, ...list.flatMap((x) => [x.schedule.name, ...x.schedule.blocks.map((b) => b.name)])].join(""));
    void sharePages(title, PAGE, (newPage) => { for (const x of list) drawSheet(x.schedule, clock24, x.link, newPage); }, plain);
  };
  const poster = (by: "teacher" | "class") => { const z = size === "big" ? BIG : LETTER; void sharePages(`${school} by ${by}`, z, drawPoster(s, by, z, clock24), plainWords(s)); };
  const teachers = () => paged(`${school} teachers`, s.teachers.flatMap((t: Teacher) => { const p = personOf(s, t); return pagesOf(pack, p).map(({ schedule }) => ({ schedule, link: linkFor(s, p, mine) })); }));
  const doors = () => paged(`${school} doors`, s.groups.flatMap((g) => pagesOf(pack, doorOf(s, g)).map(({ schedule }) => ({ schedule, link: `${location.origin}/import?${encodeShare(schedule)}` }))));
  const spread = async (by: "teacher" | "class") => {
    const { html, tabs } = toSpreadsheet(s, by);
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([tabs], { type: "text/plain" }) })]);
      toast("Copied. Now paste it into a blank sheet.");
    } catch { await copyText(tabs, "Schedule"); }
  };
  return (
    <Page title="Hand out" about="Teachers don't need this page. They open your link, pick their name, and their day is in iSchedulEDU with the countdown and bells.">
      {bad > 0 && <Bad>There {bad === 1 ? "is still one thing" : `are still ${bad} things`} to fix. <a href="#/schedule">See Schedule</a></Bad>}
      <div className="two-one flip">
        <Look s={s} short={mine} />
        <OneLink s={s} people={people} />
      </div>
      <section className="card stack">
        <h2>Print</h2>
        <ul className="prints">
          <li><div><b>Poster for the office</b><small>The whole school in color. {size === "big" ? "11 by 17 inches." : "Letter size."}</small></div><Choice label="Paper" value={size} onChange={setSize} options={[["letter", "Letter"], ["big", "11 × 17"]]} /><span className="head-tools"><button className="btn small" onClick={() => poster("teacher")}><Icon name="print" size={18} />By teacher</button><button className="btn small" onClick={() => poster("class")}><Icon name="print" size={18} />By class</button></span></li>
          <li><div><b>A page for each teacher</b><small>With their duties, and a code that puts it on their phone.</small></div><button className="btn small" onClick={teachers}><Icon name="print" size={18} />Teacher pages</button></li>
          <li><div><b>A sign for each classroom door</b><small>No duties on these, since students read them. Print them again when the schedule changes.</small></div><button className="btn small" onClick={doors}><Icon name="print" size={18} />Door signs</button></li>
        </ul>
        <p className="dim">Each one is a PDF, ready to print or email.</p>
      </section>
      <section className="card stack">
        <h2>Back to a spreadsheet</h2>
        <p>Copy it with its colors and paste it into Excel or Google Sheets.</p>
        <div className="head-tools">
          <button className="btn small" onClick={() => void spread("teacher")}><Icon name="copy" size={18} />Copy by teacher</button>
          <button className="btn small" onClick={() => void spread("class")}><Icon name="copy" size={18} />Copy by class</button>
          <button className="btn small" onClick={() => shareFile(`${fileName(school)}.csv`, "text/csv", toSpreadsheet(s, "teacher").csv)}><Icon name="down2" size={18} />CSV file</button>
        </div>
      </section>
    </Page>
  );
}
