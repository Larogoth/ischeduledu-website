import { Fragment, useDeferredValue, useMemo, useState, type ClipboardEvent } from "react";
import { go } from "../../../app/src/router";
import { formatRange } from "../../../app/src/engine/time";
import { toast, useData } from "../../../app/src/store";
import { Choice, Field, Icon, plural } from "../../../app/src/ui/bits";
import { ask } from "../../../app/src/ui/dialogs";
import { cellsOf, codesIn, readGrid, splitDays, surname, tablesOf, toSchool, used, type Cell, type Meaning, type Reading } from "../engine/read";
import { groupNames, review } from "../engine/review";
import { fromExcel, fromHtml, fromText, toText, type Grid, type Page as Tab } from "../engine/sheets";
import { dayNames, has, look, shortDays, type Cycle } from "../engine/types";
import { open, useMaybeSchool, useSample } from "../store";
import { Bad, Good } from "../ui/frame";

const KINDS: [Meaning["kind"], string][] = [["class", "A class"], ["planning", "Planning"], ["lunch", "Lunch"], ["duty", "A duty"], ["nothing", "Nothing"]];
const EXAMPLE = [["", "1st 8:00-8:50", "2nd 8:53-9:43", "3rd 9:46-10:36"], ["Ortiz", "5A Math", "5B Math", "Planning"], ["Nguyen", "5B ELA", "Planning", "5A ELA"], ["Vance", "Planning", "5A Art", "5B Art"]];

/** One thing written in the sheet, and what it was taken to mean. */
function Mean({ c, names, onChange }: { c: Cell; names: Set<string>; onChange: (m: Meaning) => void }) {
  const m = c.meaning, by = c.by;
  const [who, setWho] = useState(m.kind === "class" ? (by === "class" ? m.teacher : m.groups.map((g) => g.replace(/^@(.)/, (_, x: string) => x.toUpperCase())).join(", ")) : "");
  const put = (p: Partial<Extract<Meaning, { kind: "class" }>>) => m.kind === "class" && onChange({ ...m, ...p, sure: true });
  const read = (text: string) => {
    setWho(text);
    if (by === "class") return put({ teacher: text.trim() });
    const { codes } = codesIn(text);
    put({ groups: codes.length ? codes : text.split(",").map((x) => x.trim()).filter(Boolean).map((x) => (names.has(surname(x)) ? `@${surname(x)}` : x)) });
  };
  return (
    <li className={m.sure ? "" : "unsure"}>
      <b>{c.text.replace(/\n/g, " ")}{c.times > 1 && <small>{c.times} times</small>}</b>
      <select aria-label={`What ${c.text} means`} value={m.kind} onChange={(e) => { const kind = e.target.value as Meaning["kind"]; onChange(kind === "class" ? { kind, groups: [], grade: "", subject: c.text.replace(/\n/g, " ").slice(0, 40), teacher: "", sure: true } : { kind, sure: true }); }}>{KINDS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
      {m.kind === "class" && <>
        {by === "subject" ? <input aria-label={`Teacher of ${c.text}`} value={m.teacher} maxLength={60} placeholder="Teacher" onChange={(e) => put({ teacher: e.target.value })} />
          : <input aria-label={`Subject of ${c.text}`} list="subjects" value={m.subject} maxLength={40} placeholder="Subject" onChange={(e) => put({ subject: e.target.value })} />}
        <input aria-label={by === "class" ? `Teacher of ${c.text}` : `Class in ${c.text}`} value={who} maxLength={60} placeholder={by === "class" ? "Teacher" : "Class, like 5A"} onChange={(e) => read(e.target.value)} />
      </>}
    </li>
  );
}

export function Spreadsheet() {
  const { clock24 } = useData().settings;
  const here = useMaybeSchool();
  const sample = useSample();
  const [cycle, setCycle] = useState<Cycle>("same");
  const [texts, setTexts] = useState<string[]>([""]);
  const [day, setDay] = useState(0);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [problem, setProblem] = useState("");
  const [turn, setTurn] = useState<boolean>();
  const [by, setBy] = useState<Record<number, Reading["by"]>>({}); // for each table, when it was corrected
  const [name, setName] = useState<string>();
  const [fixes, setFixes] = useState<Record<string, Meaning>>({});
  const [all, setAll] = useState(false);
  const days = cycle === "same" ? 1 : cycle === "week" ? 5 : 2;
  const labels = shortDays({ cycle, days }), longs = dayNames({ cycle, days });
  const slow = useDeferredValue(texts);

  const readings = useMemo(() => Array.from({ length: days }, (_, d): Reading | null => { const r = slow[d]?.trim() ? readGrid(fromText(slow[d]), turn) : null; return r && { ...r, by: by[0] ?? r.by, also: r.also?.map((x, i) => ({ ...x, by: by[i + 1] ?? x.by })) }; }), [slow, days, turn, by]);
  const good = readings.filter((r): r is Reading => !!r);
  const ready = good.length === days;
  // Each kind of day has to have the same periods, or a class would land in the wrong one.
  const shape = (r: Reading) => tablesOf(r).map((x) => x.columns.length).join();
  const uneven = ready ? readings.findIndex((r) => shape(r!) !== shape(readings[0]!)) : -1;
  const cells = useMemo(() => cellsOf(readings.filter((r): r is Reading => !!r)).map((c) => (fixes[c.text] ? { ...c, meaning: fixes[c.text] } : c)), [readings, fixes]);
  const school = useMemo(() => (ready && uneven < 0 ? toSchool(readings as Reading[], cells, cycle, name) : null), [ready, uneven, readings, cells, cycle, name]);
  const wrong = useMemo(() => (school ? review(school).filter((p) => p.serious) : []), [school]);
  const reading = readings[day] ?? good[0];
  const part = useMemo(() => (reading && !reading.sideways ? used(fromText(slow[Math.max(0, readings.indexOf(reading))]), reading) : 1), [reading, readings, slow]);
  const names = useMemo(() => new Set(good.flatMap(tablesOf).flatMap((r) => (r.by === "teacher" ? r.rows.map((x) => surname(x.name)) : []))), [good]);
  const order = useMemo(() => [...cells].sort((a, b) => +a.meaning.sure - +b.meaning.sure), [cells]);
  // Ones that were unsure stay in the list once they've been corrected.
  const unsure = cellsUnsure(readings), first = order.filter((c) => unsure.has(c.text)), rest = order.filter((c) => !unsure.has(c.text));

  const put = (text: string, at = day) => { setProblem(""); setTexts(Array.from({ length: Math.max(texts.length, at + 1) }, (_, i) => (i === at ? text : texts[i] ?? ""))); };
  /** Puts a sheet in, or each day of it in its own place when it has them all. */
  const place = (grid: Grid) => {
    setBy({});
    setTurn(undefined);
    const each = splitDays(grid);
    if (!each) return put(toText(grid));
    setProblem("");
    setCycle(each.cycle);
    setDay(0);
    setTexts(each.grids.map(toText));
    toast(each.cycle === "week" ? "Found Monday to Friday in it" : "Found the A and B days in it");
  };
  const paste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData("text/html");
    const table = html && fromHtml(html);
    const grid = table && table.length > 1 ? table : fromText(e.clipboardData.getData("text/plain"));
    if (grid.length < 2) return; // a few words go in by themselves
    e.preventDefault();
    setTabs([]);
    place(grid);
  };
  const file = async (f: File) => {
    try {
      if (!/\.xls/i.test(f.name) && !/sheet|excel/.test(f.type)) { setTabs([]); place(fromText(await f.text())); return; }
      const found = fromExcel(new Uint8Array(await f.arrayBuffer())).filter((p) => p.grid.length > 1);
      if (!found.length) { setProblem("There's nothing written in that file."); return; }
      setProblem("");
      setTabs(found);
      const week = ["mon", "tue", "wed", "thu", "fri"].map((d) => found.find((p) => p.name.trim().toLowerCase().startsWith(d)));
      const letters = ["a", "b"].map((d) => found.find((p) => new RegExp(`^(day )?${d}( day)?$`, "i").test(p.name.trim())));
      const each = week.every(Boolean) ? week : letters.every(Boolean) ? letters : null;
      if (each) { setCycle(each === week ? "week" : "letters"); setDay(0); setTexts(each.map((p) => toText(p!.grid))); return; }
      // Otherwise the one that looks most like a schedule
      const best = found.map((p) => { const r = readGrid(p.grid); return { p, n: r ? tablesOf(r).reduce((n, x) => n + x.rows.length, 0) : 0 }; }).sort((a, b) => b.n - a.n)[0].p;
      place(best.grid);
    } catch (e) { setProblem((e as Error).message); }
  };
  const bad = (row: Reading["rows"][number], col: number, table: number) => {
    if (!school || !reading) return false;
    const r = tablesOf(reading)[table];
    const k = look(school), text = row.cells[col].replace(/\n/g, " "), d = Math.max(0, readings.indexOf(reading));
    return wrong.some((p) => p.lessons.some((id) => {
      const l = school.lessons.find((x) => x.id === id);
      const slot = l?.slot ? k.slot.get(l.slot) : undefined, at = slot?.at ?? -1;
      // A specials class listed with the other building was moved to that grade's own bells.
      const here = slot?.bell !== school.bells[table]?.id || (col >= at && col < at + l!.len);
      return !!l && has(l.days, d) && here && l.label === text && (r.by === "subject" || r.by === "teacher" ? r.by === "subject" || l.teachers.some((t) => row.name.includes(k.teacher.get(t)!.name)) : l.groups.some((g) => row.name.includes(k.group.get(g)!.name)));
    }));
  };
  const bring = async () => {
    if (!school) return;
    if (here && !sample && (here.lessons.length || here.teachers.length) && !(await ask({ title: "Replace the school that's here?", body: `${here.name.trim() || "The one on this device"} goes away, and this one takes its place.`, yes: "Replace it" }))) return;
    // Pasting a corrected sheet again is still the same school, so it keeps its staff link.
    const same = here && !sample && (!school.name.trim() || !here.name.trim() || school.name.trim().toLowerCase() === here.name.trim().toLowerCase());
    open(same ? { ...school, id: here.id } : school, "Brought in your spreadsheet");
    const timed = tablesOf(readings[0]!).every((r) => r.columns.some((c) => c.start !== null));
    if (!timed) toast("Now set the times of your periods");
    go(timed ? "/schedule" : "/day");
  };
  return (
    <main className="page">
      <a className="back" href="#/start"><Icon name="left" size={18} />Home</a>
      <header className="page-head"><h1>Bring in your spreadsheet</h1><p className="about">Select the whole schedule in Excel or Google Sheets, copy it, and paste it here. Mistakes show up right away.</p></header>
      <section className="card stack">
        <Field group label="Your schedule is"><Choice<Cycle> label="Your schedule is" value={cycle} onChange={(c) => { setCycle(c); setDay(0); }} options={[["same", "The same every day"], ["week", "Different by weekday"], ["letters", "A and B days"]]} /></Field>
        {days > 1 && <Choice label="Day to paste" value={day} onChange={setDay} options={labels.map((d, i) => [i, `${d}${readings[i] ? " ✓" : ""}`])} />}
        <textarea aria-label={days > 1 ? `Schedule for ${longs[day]}` : "Your schedule"} className="sheet-text" rows={reading ? 7 : 5} wrap="off" spellCheck={false} value={texts[day] ?? ""} placeholder={days > 1 ? `Paste ${longs[day]} here` : "Paste here"} onPaste={paste} onChange={(e) => put(e.target.value)} />
        <div className="head-tools">
          <label className="btn file"><Icon name="down2" />Choose a file<input type="file" accept=".xlsx,.xls,.csv,.tsv,.txt" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void file(f); }} /></label>
          {tabs.length > 1 && <select aria-label="Sheet in the file" value={tabs.findIndex((p) => toText(p.grid) === texts[day])} onChange={(e) => place(tabs[+e.target.value].grid)}><option value={-1} disabled>Choose a sheet</option>{tabs.map((p, i) => <option key={i} value={i}>{p.name}</option>)}</select>}
          {day > 0 && !texts[day]?.trim() && texts[0]?.trim() && <button className="btn" onClick={() => put(texts[0])}>Same as {longs[0]}</button>}
          {texts[day]?.trim() && <button className="btn plain" onClick={() => { put(""); setTabs([]); }}>Clear</button>}
        </div>
        {problem && <Bad>{problem}</Bad>}
        {texts[day]?.trim() && slow === texts && !readings[day] && <Bad>I can't find the periods. Copy the row with the period names or times too, and the column of names beside it. A picture or a PDF can't be read, but you can type it into a sheet first, or <a href="#/guide">let the guide walk you through it</a>.</Bad>}
      </section>
      {!texts.some((t) => t.trim()) && (
        <section className="card stack">
          <h2>It can look something like this</h2>
          <div className="scroll-x"><table className="sheet-look"><tbody>{EXAMPLE.map((r, y) => <tr key={y}>{r.map((c, x) => (y && x ? <td key={x}>{c}</td> : c ? <th key={x}>{c}</th> : <td key={x} />))}</tr>)}</tbody></table></div>
          <p>One row for each teacher or each class, and one column for each period. It doesn't need to match. Sideways is fine, and so is a tab or a table for each day, or a page for each teacher. You'll see how it was read before anything is made, and you can correct it.</p>
        </section>
      )}
      {reading && <>
        {uneven > 0 && <Bad>{longs[uneven]} doesn't have the same periods as {longs[0]}. Each day needs the same ones.</Bad>}
        {part < 0.75 && <p className="note"><Icon name="warn" size={18} /><span>It only used part of this sheet. Look at how it was read, below. If something's missing, copy only the schedule and paste that.</span></p>}
        {!ready && good.length > 0 && <p className="note"><Icon name="warn" size={18} /><span>Paste {longs.filter((_, i) => !readings[i]).join(", ")} too, and then you can bring it in.</span></p>}
        {school && (
          <section className="card stack" aria-live="polite">
            <h2>What it found</h2>
            <ul className="facts">
              <li><b>{school.teachers.length}</b>{school.teachers.length === 1 ? "teacher" : "teachers"}</li>
              <li><b>{school.groups.length}</b>{school.groups.length === 1 ? "class" : "classes"}</li>
              <li><b>{Math.max(...tablesOf(reading).map((r) => r.columns.filter((c) => c.kind === "class").length))}</b>periods</li>
            </ul>
            {school.grades.length > 0 && <p className="dim">{school.grades.map((g) => `${g.name}: ${groupNames(school, g.id)}`).join(". ")}.</p>}
            {!wrong.length ? <Good>No clashes. Nobody is in two places at once, and everyone has lunch and planning.</Good> : <>
              {wrong.slice(0, 6).map((p, i) => <Bad key={i}>{p.text}</Bad>)}
              <p className="dim">{wrong.length > 6 ? `And ${wrong.length - 6} more. ` : ""}Fix them in your sheet and paste again, or bring it in and fix them here.</p>
            </>}
            <Field label="School name"><input value={name ?? school.name} maxLength={60} placeholder="Maple Street School" onChange={(e) => setName(e.target.value)} /></Field>
            <div><button className="btn primary big" onClick={() => void bring()}>Bring it in</button></div>
          </section>
        )}
        <section className="card stack">
          <div className="card-head"><h2>How it was read</h2><button className="btn small" onClick={() => setTurn(!reading.sideways)}><Icon name="swap" size={18} />Turn it sideways</button></div>
          {tablesOf(reading).map((reading, n, list) => <Fragment key={n}>
          {list.length > 1 && <h3>{school?.bells[n]?.name ?? `Table ${n + 1}`}</h3>}
          <Field group label="Each row is"><Choice<Reading["by"]> label="Each row is" value={reading.by} onChange={(x) => { setBy({ ...by, [n]: x }); setFixes({}); }} options={[["teacher", "A teacher"], ["class", "A class"], ["subject", "A subject"]]} /></Field>
          <div className="scroll-x tall" tabIndex={0} role="region" aria-label="Your schedule as it was read"><table className="sheet-look">
            <thead><tr><th>{reading.by[0].toUpperCase() + reading.by.slice(1)}</th>{reading.columns.map((c, i) => <th key={i}>{c.name}{c.start !== null && c.end !== null && <small>{formatRange(c.start, c.end, clock24)}</small>}</th>)}</tr></thead>
            <tbody>{reading.rows.map((r, y) => <tr key={y}><th scope="row">{r.name}</th>{r.cells.map((c, x) => <td key={x} className={bad(r, x, n) ? "bad" : ""}>{c.replace(/\n/g, " ")}</td>)}</tr>)}</tbody>
          </table></div></Fragment>)}
          {!reading.columns.some((c) => c.start !== null) && <p className="note"><Icon name="warn" size={18} /><span>There are no times in this sheet. You'll set them right after you bring it in.</span></p>}
        </section>
        <section className="card stack">
          <h2>{first.length ? "Is this right?" : "What each thing means"}</h2>
          <p className="dim">{first.length ? `It wasn't sure about ${plural(first.length, "of these", "of these")}. Check ${first.length === 1 ? "it" : "them"} and fix what's wrong.` : "It recognized everything. Look through it if you like."}</p>
          <datalist id="subjects">{school?.subjects.map((x) => <option key={x.id} value={x.name} />)}</datalist>
          <ul className="means">{[...first, ...(all ? rest : [])].map((c) => <Mean key={`${c.by}${c.text}`} c={c} names={names} onChange={(m) => setFixes((old) => ({ ...old, [c.text]: m }))} />)}</ul>
          {rest.length > 0 && <div><button className="linkish" onClick={() => setAll(!all)}>{all ? "Hide the ones it's sure about" : `Show the ${rest.length} it's sure about`}</button></div>}
        </section>
      </>}
    </main>
  );
}
const cellsUnsure = (r: (Reading | null)[]) => new Set(cellsOf(r.filter((x): x is Reading => !!x)).filter((c) => !c.meaning.sure).map((c) => c.text));
