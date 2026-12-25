import { useMemo } from "react";
import { isoOf } from "../../../app/src/engine/time";
import { checkForUpdate, install, isInstalled, useInstaller } from "../../../app/src/pwa";
import { go } from "../../../app/src/router";
import { update, useData } from "../../../app/src/store";
import { Choice, Field, Icon } from "../../../app/src/ui/bits";
import { Sheet, ask } from "../../../app/src/ui/dialogs";
import { copyText, fileName, shareFile } from "../../../app/src/ui/files";
import type { Settings } from "../../../app/src/engine/types";
import { encodeCopy, toFile } from "../engine/copy";
import { useLink } from "../online";
import { open, setSample, useSample, useSchool } from "../store";

export function More({ onClose }: { onClose: () => void }) {
  const s = useSchool();
  const sample = useSample();
  const mine = useLink(s);
  const { theme, clock24 } = useData().settings;
  const set = (p: Partial<Settings>) => update((d) => ({ settings: { ...d.settings, ...p } }));
  const installer = useInstaller();
  const link = useMemo(() => `${location.origin}/school/#/open?${encodeCopy(s)}`, [s]);
  const name = s.name.trim() || "School schedule";
  return (
    <Sheet title="More" onClose={onClose}>
      <section className="stack">
        <h3>Get help from someone</h3>
        <p>Send them a copy. They can work on it on their own device and send it back to you.</p>
        <div className="head-tools">
          {"share" in navigator && <button className="btn" onClick={() => navigator.share({ title: name, url: link }).catch(() => {})}><Icon name="share" />Send a copy</button>}
          <button className="btn" onClick={() => copyText(link, "Link")}><Icon name="link" />Copy link</button>
        </div>
      </section>
      <section className="stack">
        <h3>Keep it safe</h3>
        <p>It's saved in this browser, on this device only. A backup keeps it safe and moves it to another computer.{mine && !sample && " Your staff link goes with it, so keep the file to yourself."}</p>
        <div className="head-tools">
          <button className="btn" onClick={() => shareFile(`${fileName(name)} ${isoOf(new Date())}.json`, "application/json", toFile(s, sample ? null : mine))}><Icon name="down2" />Save a backup</button>
          <button className="btn" onClick={() => { onClose(); go("/open"); }}>Open a copy</button>
        </div>
      </section>
      <section className="stack">
        <h3>Look</h3>
        <Field group label="Theme"><Choice label="Theme" value={theme} onChange={(x) => set({ theme: x })} options={[["auto", "Match device"], ["light", "Light"], ["dark", "Dark"]]} /></Field>
        <Field group label="Clock"><Choice label="Clock" value={clock24} onChange={(x) => set({ clock24: x })} options={[[false, "2:30 PM"], [true, "14:30"]]} /></Field>
      </section>
      <section className="stack">
        <h3>This page</h3>
        <div className="head-tools">
          {!isInstalled() && installer && <button className="btn" onClick={() => void install()}><Icon name="down2" />Install on this device</button>}
          <button className="btn" onClick={() => void checkForUpdate()}>Check for updates</button>
          <a className="btn" href="mailto:ischeduledu@gmail.com?subject=iSchedulEDU%20School">Email us</a>
        </div>
        {!sample && <button className="btn plain warn" onClick={async () => { if (await ask({ title: "Start over?", body: `This takes the school off this device. Save a backup first if you might want it.${mine ? " Your staff link keeps working. To take that offline too, turn it off in Hand out first." : ""}`, yes: "Start over", danger: true })) { onClose(); open(null, "Started over"); go("/start"); } }}><Icon name="trash" />Start over</button>}
        {sample && <button className="btn plain" onClick={() => { onClose(); setSample(false); go("/start"); }}>Leave the sample</button>}
      </section>
    </Sheet>
  );
}
