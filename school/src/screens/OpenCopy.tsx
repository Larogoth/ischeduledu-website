import { useMemo, useState } from "react";
import { go, replace } from "../../../app/src/router";
import { isoOf } from "../../../app/src/engine/time";
import { Field, Icon, plural } from "../../../app/src/ui/bits";
import { fileName, shareFile } from "../../../app/src/ui/files";
import { isCopy, linkIn, readCopy, toFile } from "../engine/copy";
import type { School } from "../engine/types";
import { cleanLink, keepLink, linkOf } from "../online";
import { open, useMaybeSchool, useSample } from "../store";
import { Bad } from "../ui/frame";

export function OpenCopy({ query }: { query: string }) {
  const here = useMaybeSchool();
  const sample = useSample();
  const [text, setText] = useState(isCopy(query) ? query : "");
  const [found, problem] = useMemo((): [School | null, string] => { try { return text.trim() ? [readCopy(text), ""] : [null, ""]; } catch (e) { return [null, (e as Error).message]; } }, [text]);
  const mine = here && !sample ? here : null;
  return (
    <main className="page narrow">
      <header className="page-head"><h1>Open a copy</h1></header>
      {found ? (
        <section className="card stack">
          <h2>{found.name.trim() || "A school"}</h2>
          <p>{plural(found.groups.length, "class", "classes")}, {plural(found.teachers.length, "teacher")}, {found.lessons.length ? `${plural(found.lessons.length, "class period")} on the schedule` : "no schedule yet"}.</p>
          {mine && <>
            <p className="note"><Icon name="warn" size={18} /><span>This takes the place of {mine.name.trim() ? `${mine.name.trim()}, which is` : "the school that's"} on this device now.</span></p>
            <button className="btn" onClick={() => shareFile(`${fileName(mine.name.trim() || "School schedule")} ${isoOf(new Date())}.json`, "application/json", toFile(mine, linkOf(mine)))}><Icon name="down2" />Save a backup of mine first</button>
          </>}
          <button className="btn primary" onClick={() => { const link = cleanLink(linkIn(text)); if (link) keepLink(link); open(found, "Opened the copy"); replace(found.lessons.length ? "/schedule" : "/start"); }}>Open it</button>
          <button className="btn plain" onClick={() => go("/start")}>Cancel</button>
        </section>
      ) : (
        <section className="card stack">
          <Field label="Paste the link"><input value={text.startsWith("{") ? "" : text} placeholder="https://ischeduledu.app/school/…" onChange={(e) => setText(e.target.value)} /></Field>
          <label className="btn file">Choose a backup file<input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void f?.text().then(setText); }} /></label>
          {problem && <Bad>{problem}</Bad>}
        </section>
      )}
    </main>
  );
}
