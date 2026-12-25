import { useMemo, useState } from "react";
import { encodeShare } from "../../../app/src/engine/share";
import { drawSheet, inFont, PAGE } from "../../../app/src/engine/sheet";
import { encodeStaff, painter, type Person } from "../../../app/src/engine/staff";
import { formatRange, formatTime } from "../../../app/src/engine/time";
import type { Schedule } from "../../../app/src/engine/types";
import { toast, useData } from "../../../app/src/store";
import { Choice, Field, Icon, paper, plural } from "../../../app/src/ui/bits";
import { Qr, copyText, fileName, shareFile, sharePages, useSheetFonts } from "../../../app/src/ui/files";
import { classDay, dutiesOf, gradeColor, teacherDay } from "../engine/days";
import { doorOf, packOf, pagesOf, personOf } from "../engine/hand";
import { BIG, LETTER, drawPoster, plainWords } from "../engine/poster";
import { review } from "../engine/review";
import { toSpreadsheet } from "../engine/table";
import { dayNames, has, shortDays, type School, type Teacher } from "../engine/types";
import { useSchool } from "../store";
import { Bad, Page } from "../ui/frame";

const staffLink = (s: School, people: Person[]) => `${location.origin}/app/#/import?${encodeStaff(packOf(s, people))}`;

/** What one teacher will see, at any time of any day. */
function Look({ s }: { s: School }) {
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
          <button className="btn small" onClick={() => copyText(staffLink(s, [personOf(s, t)]), `${t.name}'s link`)}><Icon name="link" size={18} />Copy a link with only {t.name}</button>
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
  const link = useMemo(() => (people.length ? staffLink(s, people) : ""), [s, people]);
  const bad = useMemo(() => review(s).filter((p) => p.serious).length, [s]);
  if (!people.length) return <Page title="Hand out" about="Each teacher's own day, on their own phone."><p className="empty">There's no schedule to hand out yet.<a className="btn primary" href="#/schedule">Go to Schedule</a></p></Page>;
  const school = s.name.trim() || "Our school";
  const pack = packOf(s, people);
  const paged = (title: string, list: { schedule: Schedule; link: string }[]) => {
    const plain = inFont([title, ...list.flatMap((x) => [x.schedule.name, ...x.schedule.blocks.map((b) => b.name)])].join(""));
    void sharePages(title, PAGE, (newPage) => { for (const x of list) drawSheet(x.schedule, clock24, x.link, newPage); }, plain);
  };
  const poster = (by: "teacher" | "class") => { const z = size === "big" ? BIG : LETTER; void sharePages(`${school} by ${by}`, z, drawPoster(s, by, z, clock24), plainWords(s)); };
  const teachers = () => paged(`${school} teachers`, s.teachers.flatMap((t: Teacher) => { const p = personOf(s, t); return pagesOf(pack, p).map(({ schedule }) => ({ schedule, link: staffLink(s, [p]) })); }));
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
        <Look s={s} />
        <section className="card stack">
          <h2>One link for everyone</h2>
          <p>It has {plural(people.length, "person", "people")} in it{s.specialDays.length ? `, with your ${s.specialDays.map((d) => d.name.toLowerCase()).join(" and ")} times` : ""}. Email it or post it where your staff will see it.</p>
          <div className="head-tools">
            {"share" in navigator && <button className="btn primary" onClick={() => navigator.share({ title: `${school} schedule`, text: `${school} schedule. Open it and pick your name.`, url: link }).catch(() => {})}><Icon name="share" />Send</button>}
            <button className={`btn${"share" in navigator ? "" : " primary"}`} onClick={() => copyText(link, "Link")}><Icon name="link" />Copy link</button>
          </div>
          <div className="share"><Qr text={link} long="That's too many people for one code to scan. Send the link, or print the teacher pages, which each have a code of their own." /></div>
          <p className="dim">The schedule is inside the link, so nothing is kept online, and anyone with the link can read it. If you change something later, send a new link. It takes the place of the old one.</p>
        </section>
      </div>
      <section className="card stack">
        <h2>Print</h2>
        <ul className="prints">
          <li><div><b>Poster for the office</b><small>The whole school in color. {size === "big" ? "11 by 17 inches." : "Letter size."}</small></div><Choice label="Paper" value={size} onChange={setSize} options={[["letter", "Letter"], ["big", "11 × 17"]]} /><span className="head-tools"><button className="btn small" onClick={() => poster("teacher")}><Icon name="print" size={18} />By teacher</button><button className="btn small" onClick={() => poster("class")}><Icon name="print" size={18} />By class</button></span></li>
          <li><div><b>A page for each teacher</b><small>With their duties, and a code that puts it on their phone.</small></div><button className="btn small" onClick={teachers}><Icon name="print" size={18} />Teacher pages</button></li>
          <li><div><b>A sign for each classroom door</b><small>No duties on these, since students read them.</small></div><button className="btn small" onClick={doors}><Icon name="print" size={18} />Door signs</button></li>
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
