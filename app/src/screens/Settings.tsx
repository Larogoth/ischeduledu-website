import { useEffect, useState } from "react";
import { toCalendar } from "../engine/ics";
import { addDays, isoOf } from "../engine/time";
import type { Settings as S } from "../engine/types";
import { checkForUpdate, install, isApple, isInstalled, useInstaller, version } from "../pwa";
import { pushKey, pushOn, pushSupported, turnPushOff, turnPushOn } from "../push";
import { playSound, previewVolume } from "../ring";
import { cleanData, emptyData } from "../engine/defaults";
import { getData, replaceAll, toast, update, useData, useDemo } from "../store";
import { Coffee, Choice, Field, Icon, Switch, plural } from "../ui/bits";
import { Sheet, ask } from "../ui/dialogs";
import { shareFile } from "../ui/files";

declare const __BUILT__: string;

function CalendarSheet({ onClose }: { onClose: () => void }) {
  const data = useData();
  const today = isoOf(new Date());
  const [weeks, setWeeks] = useState(4);
  const [what, setWhat] = useState<"both" | "bells" | "classes">("bells");
  const { text, count } = toCalendar(data, { from: today, to: addDays(today, weeks * 7 - 1), classes: what !== "bells", bells: what !== "classes" });
  return (
    <Sheet title="Bells in your phone's calendar" onClose={onClose} foot={
      <button className="btn primary" disabled={!count} onClick={() => { void shareFile("iSchedulEDU.ics", "text/calendar", text); onClose(); }}>{count ? `Add ${plural(count, "entry", "entries")}` : "Nothing to add"}</button>
    }>
      <p>Your calendar app rings even when the phone is locked or offline. If your schedule changes, delete these and add them again.</p>
      <Field group label="Add"><Choice label="Add" value={what} onChange={setWhat} options={[["bells", "Bells"], ["classes", "Classes"], ["both", "Both"]]} /></Field>
      <Field group label="For"><Choice label="For" value={weeks} onChange={setWeeks} options={[[1, "1 week"], [4, "4 weeks"], [12, "12 weeks"]]} /></Field>
      <p className="dim">Tip: put them in a calendar of their own so they're easy to remove.</p>
    </Sheet>
  );
}

function PushSwitch() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [on, setOn] = useState(pushOn);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void pushKey().then((k) => setReady(!!k)); }, []);
  if (ready === null) return null;
  if (!ready && !on) return null; // the site owner hasn't turned this on
  if (!pushSupported()) return <p className="note"><Icon name="bell" size={18} />{isApple() ? "To get bells while your iPhone or iPad is locked, first add iSchedulEDU to your Home Screen, then open it from there." : "This browser can't ring while the app is closed. Use the calendar option below."}</p>;
  const flip = async (v: boolean) => {
    setBusy(true);
    try {
      if (v) {
        // Asked here, straight from the tap: Safari refuses it any later.
        if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications are blocked for this site. Allow them in your browser's settings.");
        await turnPushOn();
        toast("Bells will ring even when the app is closed");
      } else await turnPushOff();
      setOn(v);
    } catch (e) {
      toast((e as Error).message);
    }
    setBusy(false);
  };
  return <div aria-busy={busy}><Switch label="Ring when the app is closed" note="Sends a notification at each bell. Our server is told the times, never your class names. Open the app at least every two weeks to keep it going." on={on} onChange={(v) => !busy && void flip(v)} /></div>;
}

export function Settings() {
  const { settings: s } = useData();
  const set = (p: Partial<S>) => update((d) => ({ settings: { ...d.settings, ...p } }));
  const installer = useInstaller();
  const demo = useDemo();
  const [cal, setCal] = useState(false);
  const [note, setNote] = useState(() => ("Notification" in window ? Notification.permission : "denied"));

  const restore = async (f?: File) => {
    if (!f) return;
    try {
      const raw = JSON.parse(await f.text());
      if (raw?.app !== "iSchedulEDU" || !raw.data) throw new Error();
      const n = cleanData(raw.data).schedules.length;
      if (await ask({ title: "Replace everything on this device?", body: `The backup has ${plural(n, "schedule")}. What's here now will be replaced.`, yes: "Replace", danger: true })) { replaceAll(raw.data); toast("Backup restored"); }
    } catch {
      toast("That file isn't an iSchedulEDU backup.");
    }
  };
  const backup = () => shareFile(`iSchedulEDU backup ${isoOf(new Date())}.json`, "application/json", JSON.stringify({ app: "iSchedulEDU", data: getData() }, null, 1));

  return (
    <main className="page">
      <header className="page-head"><h1>Settings</h1></header>
      <div className="settings">
        <section className="card stack">
          <h2>Bells</h2>
          <p className="dim">Bells ring while iSchedulEDU is open. On a computer it can sit behind other windows. On a phone, keep it on the screen.</p>
          <Field group label="Sound">
            <Choice label="Sound" value={s.sound} onChange={(sound) => { set({ sound }); void playSound(sound, s.volume); }} options={[["ding", "Ding"], ["bell", "School bell"], ["chime", "Chimes"], ["none", "Silent"]]} />
          </Field>
          {s.sound !== "none" && (
            <Field group label="Volume"><span className="volume"><input type="range" min={0.1} max={1} step={0.1} value={s.volume} aria-label="Volume" aria-valuetext={`${Math.round(s.volume * 100)}%`}
              onChange={(e) => { set({ volume: +e.target.value }); previewVolume(s.sound, +e.target.value); }} onTouchEnd={(e) => previewVolume(s.sound, +e.currentTarget.value, true)} /><output>{Math.round(s.volume * 100)}%</output><button className="btn small" onClick={() => void playSound(s.sound, s.volume).then((ok) => ok || toast("This device didn't let the sound play. Tap Test again."))}>Test</button></span></Field>
          )}
          <Switch label="Keep ringing until I stop it" note="Up to a minute. Otherwise it rings once." on={s.insist} onChange={(insist) => set({ insist })} />
          <Field label="Warn me before a class ends">
            <select value={s.warn} onChange={(e) => set({ warn: +e.target.value })}>{[0, 1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n ? `${n} min before` : "No warning"}</option>)}</select>
          </Field>
          <Switch label="Ring when classes start" note="Only when the bell before it didn't just ring." on={s.startBell} onChange={(startBell) => set({ startBell })} />
          <p className="dim">Turn bells off for a class on its schedule, or for a weekday in the <a href="#/calendar">calendar</a>.</p>
        </section>

        <section className="card stack">
          <h2>When the app isn't open</h2>
          {"Notification" in window && note === "default" && <button className="btn" onClick={() => void Notification.requestPermission().then(setNote)}><Icon name="bell" />Show a notification when I'm in another window</button>}
          <PushSwitch />
          <button className="btn" onClick={() => setCal(true)}><Icon name="calendar" />Put bells in my phone's calendar</button>
          <p className="dim">Web apps can't ring through a phone's silent switch the way the Clock app does. For a bell you can't miss, leave the <a href="#/board">classroom display</a> open.</p>
        </section>

        <section className="card stack">
          <h2>Look</h2>
          <Field group label="Theme"><Choice label="Theme" value={s.theme} onChange={(theme) => set({ theme })} options={[["auto", "Match device"], ["light", "Light"], ["dark", "Dark"]]} /></Field>
          <Field group label="Clock"><Choice label="Clock" value={s.clock24} onChange={(clock24) => set({ clock24 })} options={[[false, "2:30 PM"], [true, "14:30"]]} /></Field>
        </section>

        <section className="card stack">
          <h2>This app</h2>
          {isInstalled() ? <p className="dim">Installed on this device.</p>
            : installer ? <button className="btn primary" onClick={() => void install()}><Icon name="down2" />Install on this device</button>
            : isApple() ? <p>To install: tap <Icon name="share" size={18} /> <b>Share</b> in Safari, then <b>Add to Home Screen</b>.</p>
            : <p>To install: open your browser's menu and choose <b>Install</b> or <b>Add to Home screen</b>.</p>}
          <button className="btn" onClick={() => void checkForUpdate()}>Check for updates</button>
          <p className="dim">Updated {__BUILT__}{version && `, version ${version}`}. New versions arrive by themselves.</p>
        </section>

        {!demo && <section className="card stack">
          <h2>Your data</h2>
          <p className="dim">Schedules are kept in this browser on this device. Save a backup to move them or keep them safe.</p>
          <div className="head-tools">
            <button className="btn" onClick={backup}><Icon name="down2" />Save a backup</button>
            <label className="btn file">Restore a backup<input type="file" accept=".json,application/json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
          <button className="btn plain warn" onClick={async () => { if (await ask({ title: "Erase everything?", body: "All schedules, days off and settings on this device will be deleted. Save a backup first if you might want them.", yes: "Erase", danger: true })) { replaceAll(emptyData()); toast("Everything was erased"); } }}><Icon name="trash" />Erase everything</button>
        </section>}

        <section className="card stack">
          <h2>Help</h2>
          <a className="btn" href="#/help"><Icon name="help" />Guides and questions</a>
          <a className="btn" href="mailto:ischeduledu@gmail.com?subject=iSchedulEDU%20web%20app">Email us</a>
          <a className="btn plain" href="/privacy-policy" target="_blank" rel="noopener">Privacy policy</a>
        </section>
        <Coffee />
      </div>
      {cal && <CalendarSheet onClose={() => setCal(false)} />}
    </main>
  );
}
