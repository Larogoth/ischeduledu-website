import { useEffect, useRef, useState } from "react";
import { OnlineError, openShort, shortIn, shortLink, type Short } from "../engine/online";
import { decodeShare } from "../engine/share";
import { decodeStaff, isStaffLink, whoIn, type Pack } from "../engine/staff";
import { formatRange } from "../engine/time";
import type { Schedule } from "../engine/types";
import { replace } from "../router";
import { saveSchedule, setDemo, toast, uniqueName, useData, useDemo } from "../store";
import { Icon, Strip, hoursOf } from "../ui/bits";
import { CopyForHome } from "./CopyForHome";
import { Staff } from "./Staff";

function Scanner({ onFound, onClose }: { onFound: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState("");
  const found = useRef(onFound);
  found.current = onFound;
  useEffect(() => {
    let live = true;
    let stream: MediaStream | undefined;
    let timer = 0;
    void (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } });
      } catch (e) {
        const name = (e as Error).name;
        setProblem(name === "NotAllowedError" ? "The camera is blocked. Allow it for this site in your browser's settings, or use a photo of the code." : "No camera was found. Use a photo of the code instead.");
        return;
      }
      if (!live) return stream.getTracks().forEach((t) => t.stop());
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      const { default: jsQR } = await import("jsqr");
      const canvas = document.createElement("canvas");
      const look = () => {
        if (!live) return;
        if (v.videoWidth) {
          const k = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight));
          canvas.width = v.videoWidth * k;
          canvas.height = v.videoHeight * k;
          const c = canvas.getContext("2d", { willReadFrequently: true })!;
          c.drawImage(v, 0, 0, canvas.width, canvas.height);
          const hit = jsQR(c.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
          if (hit?.data) return found.current(hit.data);
        }
        timer = window.setTimeout(look, 150);
      };
      look();
    })();
    return () => { live = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return (
    <div className="scanner">
      {problem ? <p className="note bad"><Icon name="warn" size={18} />{problem}</p> : <video ref={video} muted playsInline />}
      <button className="btn" onClick={onClose}>Stop scanning</button>
    </div>
  );
}

async function readPhoto(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const { default: jsQR } = await import("jsqr");
  for (const max of [1600, 900, 500]) {
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = img.width * k;
    canvas.height = img.height * k;
    const c = canvas.getContext("2d")!;
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    const hit = jsQR(c.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    if (hit?.data) return hit.data;
  }
  throw new Error("No code was found in that picture.");
}

// A file opened with the app from the computer's file manager.
let handed: string | null = null;
export const handOver = (text: string) => { handed = text; };

export function Import({ query }: { query: string }) {
  const { settings, schedules } = useData();
  const demo = useDemo();
  const [text, setText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<Schedule | null>(null);
  const [staff, setStaff] = useState<Pack | null>(null);
  const [short, setShort] = useState<Short | null>(null);
  const [opening, setOpening] = useState(false);
  const [again, setAgain] = useState(false);
  const turn = useRef(0);
  useEffect(() => () => { turn.current++; }, []);
  /** Gets what a school put online behind its short link. */
  const fetchShort = async (s: Short) => {
    const mine = ++turn.current;
    setShort(s);
    setOpening(true);
    setError("");
    setAgain(false);
    try {
      const pack = decodeStaff(await openShort(s.code));
      if (mine === turn.current) setStaff(pack);
    } catch (e) {
      if (mine !== turn.current) return;
      setError((e as Error).message);
      setAgain(e instanceof OnlineError && e.again);
    }
    setOpening(false);
  };
  const read = (t: string) => {
    setScanning(false);
    setAgain(false);
    try {
      const code = isStaffLink(t) ? null : shortIn(t);
      if (code) return void fetchShort(code);
      setShort(null);
      if (isStaffLink(t)) setStaff(decodeStaff(t));
      else if (/^s=|\/s\/?#/.test(t)) throw new Error("Part of that link is missing. It should end in 8 letters and numbers, like k7pm-2qxd.");
      else if (/[?&#\s]copy=/.test(t)) throw new Error("That's a copy of a whole school. Open it in the schedule maker at ischeduledu.app/school.");
      else setFound(decodeShare(t));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    if (handed) { read(handed); handed = null; } else if (query.includes("data=") || query.startsWith("s=") || isStaffLink(query)) read(query);
  }, [query]);
  const open = async (file?: File) => {
    if (!file) return;
    try {
      read(file.type.startsWith("image/") ? await readPhoto(file) : await file.text());
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (staff) return <Staff pack={staff} first={short ? whoIn(staff, short.who) : -1} link={short ? shortLink(short) : undefined} onClose={() => { setStaff(null); replace("/schedules"); }} />;
  if (opening) return <main className="page narrow"><header className="page-head"><h1>Getting your schedule</h1></header><p className="dim" role="status">This takes a few seconds.</p></main>;
  if (found) {
    const same = schedules.some((s) => s.name.toLowerCase() === found.name.toLowerCase());
    return (
      <main className="page narrow">
        <header className="page-head"><div><h1>{found.name}</h1><p>{hoursOf(found, settings.clock24)}</p></div></header>
        <Strip blocks={found.blocks} />
        <ol className="run card">{found.blocks.map((b) => <li key={b.id}><i className="dot" style={{ background: b.color }} /><b>{b.name}</b><span>{formatRange(b.start, b.end, settings.clock24)}</span></li>)}</ol>
        {same && !demo && <p className="note"><Icon name="warn" size={18} />You already have {found.name}. This one will be saved as {uniqueName(found.name)}.</p>}
        <div className="head-tools">
          <button className="btn primary" onClick={() => { if (demo) setDemo(false); const s = saveSchedule(found); toast(`Added ${s.name}`); replace(`/schedules/${s.id}`); }}>Add to my schedules</button>
          <button className="btn" onClick={() => { setFound(null); replace("/schedules"); }}>Not now</button>
        </div>
        <CopyForHome />
      </main>
    );
  }
  return (
    <main className="page narrow">
      <a className="back" href="#/schedules"><Icon name="left" size={18} />Schedules</a>
      <header className="page-head"><h1>Import a schedule</h1></header>
      {error && <p className="note bad" role="alert"><Icon name="warn" size={18} />{error}</p>}
      {again && short && <button className="btn primary" onClick={() => void fetchShort(short)}>Try again</button>}
      <section className="card stack">
        <h2>Scan a code</h2>
        {scanning ? <Scanner onFound={read} onClose={() => setScanning(false)} /> : (
          <div className="head-tools">
            <button className="btn primary" onClick={() => { setError(""); setScanning(true); }}><Icon name="camera" />Use the camera</button>
            <label className="btn file">Choose a photo<input type="file" accept="image/*" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
        )}
      </section>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); read(text); }}>
        <h2>Paste or type a link</h2>
        <div className="paste"><input value={text} onChange={(e) => setText(e.target.value)} aria-label="Schedule link" placeholder="ischeduledu.app/…" /><button className="btn" disabled={!text.trim()}>Open</button></div>
      </form>
      <section className="card stack">
        <h2>Open a file</h2>
        <p className="dim">Schedule files end in .ischedule.</p>
        <label className="btn file">Choose a file<input type="file" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} /></label>
      </section>
    </main>
  );
}
