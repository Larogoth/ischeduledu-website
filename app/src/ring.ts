import { useSyncExternalStore } from "react";
import { upcomingBells, type TimedBell } from "./engine/bells";
import { addDays, isoOf } from "./engine/time";
import type { Settings } from "./engine/types";
import { isApple, isInstalled } from "./pwa";
import { getData, onData } from "./store";

// Rings while the app is open. Bells for a closed app are in push.ts.

let ctx: AudioContext | null = null;
let fresh = false;
let works = false;
let ding: Promise<AudioBuffer> | null = null;
let stopSound: (() => void) | null = null;
let playing: { out: GainNode | null; since: number; volume: number } | null = null;

type Sound = Exclude<Settings["sound"], "none">;
const LASTS: Record<Sound, number> = { ding: 5.8, bell: 2.5, chime: 4.2 };
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Ears judge loudness by ratio, so a straight line would bunch all the change at the quiet end. */
const loudness = (volume: number) => volume ** 1.5;

/** Null until the first tap: a player made before it can stay silent on an iPhone. */
function player(): AudioContext | null {
  if (!ctx && navigator.userActivation?.hasBeenActive !== false) {
    ctx = new AudioContext();
    fresh = true;
  }
  return ctx;
}

// Looked at twice a second by the ringer, so a bell in a hidden page needn't wait on the browser's slowed-down timers.
let beat = { at: 0, clock: 0, moving: false };
function feelPulse() {
  if (!ctx) return;
  beat = { at: Date.now(), clock: ctx.currentTime, moving: ctx.state === "running" && ctx.currentTime > beat.clock && Date.now() - beat.at < 5000 };
  if (beat.moving) works = true;
}

/** An iPhone can call a player "running" while its clock stands still and nothing is heard. So watch the clock. */
async function ticking(c: AudioContext) {
  if (beat.moving && c.state === "running" && Date.now() - beat.at < 1500) return true;
  if (c.state !== "running") await Promise.race([c.resume().catch(() => {}), wait(250)]);
  const from = c.currentTime;
  for (let i = 0; i < 12 && c.state === "running"; i++) {
    if (c.currentTime > from) return true;
    await wait(20);
  }
  return false;
}

let waking: Promise<boolean> | null = null;
/** Gets the player going, replacing it if it's stuck. False when this device won't play that way. */
const wake = () => (waking ??= (async () => {
  try {
    let c = player();
    if (!c) return false;
    if (fresh && isApple() && isInstalled()) {
      // In a Home Screen app the first start can be silent. Leaving the app and coming back cures it, and so does this.
      fresh = false;
      let late = false;
      await Promise.race([c.resume().then(() => late ? undefined : c!.suspend()).catch(() => {}), wait(250)]);
      late = true;
    }
    if (await ticking(c)) return true;
    if (navigator.userActivation?.isActive === false) return false; // a new one would need a tap
    beat = { at: 0, clock: 0, moving: false };
    void c.close().catch(() => {});
    ctx = c = new AudioContext();
    return await ticking(c);
  } catch {
    return false; // no audio on this device
  }
})().then((ok) => { works = ok; waking = null; return ok; }));

/** Browsers only allow sound after a tap. It runs on every one: a phone call or a locked screen turns sound back off. */
export function unlockSound() {
  try {
    const c = player();
    if (c && c.state !== "running") void c.resume().catch(() => {}); // straight from the tap, or it doesn't count
    ding ??= fetch(`${import.meta.env.BASE_URL}ding.mp3`).then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b));
    ding.catch(() => (ding = null));
  } catch { /* no audio on this device */ }
  void wake();
}
export const soundReady = () => (works && ctx?.state === "running") || spareReady;

function strike(c: BaseAudioContext, out: AudioNode, at: number, hz: number, secs: number, partials: [number, number][]) {
  for (const [ratio, level] of partials) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.frequency.value = hz * ratio;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + secs / Math.sqrt(ratio));
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + secs);
  }
}

async function sound(kind: Sound): Promise<(c: BaseAudioContext, out: AudioNode, t: number) => void> {
  const buffer = kind === "ding" ? await ding?.catch(() => null) : null;
  return (c, out, t) => {
    if (buffer) {
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.connect(out);
      src.start(t);
    } else if (kind === "bell") {
      for (let i = 0; i < 26; i++) strike(c, out, t + i * 0.07, 1180, 0.45, [[1, 0.16], [2.76, 0.12], [5.4, 0.06]]);
    } else {
      [659, 523, 587, 392].forEach((hz, i) => strike(c, out, t + i * 0.55, hz, 2.4, [[1, 0.35], [2, 0.1], [3.01, 0.05]]));
    }
  };
}

// ---- the spare player ----
// Some iPhone versions never let a Home Screen app use the player above. A plain sound file still works there. Its
// volume can't be changed on a phone, so each file is made at the right loudness.
let spare: HTMLAudioElement | null = null;
let spareReady = false;
const files = new Map<string, Promise<string>>();

const file = (kind: Sound, volume: number) => {
  const key = `${kind}${volume}`;
  if (!files.has(key)) files.set(key, (async () => {
    const rate = 22050;
    const c = new OfflineAudioContext(1, Math.ceil(rate * LASTS[kind]), rate);
    const out = c.createGain();
    out.gain.value = loudness(volume);
    out.connect(c.destination);
    (await sound(kind))(c, out, 0);
    const wave = (await c.startRendering()).getChannelData(0);
    const v = new DataView(new ArrayBuffer(44 + wave.length * 2));
    const word = (at: number, s: string) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
    word(0, "RIFF"); v.setUint32(4, 36 + wave.length * 2, true); word(8, "WAVEfmt "); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, wave.length * 2, true);
    wave.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
    return URL.createObjectURL(new Blob([v], { type: "audio/wav" }));
  })());
  return files.get(key)!;
};

/** Plays the sound, again and again for `forSeconds` if given. Says whether the device let it. */
export async function playSound(kind: Settings["sound"], volume: number, forSeconds = 0): Promise<boolean> {
  stopSound?.();
  if (kind === "none" || !volume) return true;
  unlockSound();
  let timer = 0;
  let quiet = () => {};
  stopSound = () => {
    clearInterval(timer);
    quiet();
    stopSound = null;
    playing = null;
  };
  const stop = stopSound; // kept from before the waits below, so a Stop pressed during them counts
  playing = { out: null, since: Date.now(), volume };
  const again = (once: () => void) => {
    if (!forSeconds) return;
    timer = window.setInterval(once, kind === "bell" ? 2600 : kind === "chime" ? 4200 : 5900);
    setTimeout(() => stop === stopSound && stop(), forSeconds * 1000);
  };

  const [play, ok] = await Promise.all([sound(kind), wake()]);
  if (stop !== stopSound) return true;
  if (ok && ctx) {
    const c = ctx;
    const out = c.createGain();
    out.gain.value = loudness(playing?.volume ?? volume); // the slider may have moved on
    out.connect(c.destination);
    quiet = () => {
      out.gain.cancelScheduledValues(c.currentTime);
      out.gain.setTargetAtTime(0, c.currentTime, 0.03);
      setTimeout(() => out.disconnect(), 300);
    };
    const once = () => play(c, out, c.currentTime + 0.02);
    playing = { out, since: Date.now(), volume };
    once();
    again(once);
    return true;
  }

  try {
    const src = await file(kind, volume);
    if (stop !== stopSound) return true;
    const el = (spare ??= new Audio());
    el.src = src;
    quiet = () => el.pause();
    await el.play();
    spareReady = true;
    playing = { out: null, since: Date.now(), volume };
    again(() => { el.currentTime = 0; void el.play().catch(() => {}); });
    return true;
  } catch {
    // Not allowed right now. Drop it: a sound saved up would ring minutes late, at the next tap.
    if (stop === stopSound) stop();
    return false;
  }
}

/** For the volume slider: changes the sound you're hearing, or plays one if it's quiet or has faded. */
export function previewVolume(kind: Settings["sound"], volume: number, letGo = false) {
  if (playing) playing.volume = volume;
  if (ctx && playing?.out && Date.now() - playing.since < 2000) playing.out.gain.setTargetAtTime(loudness(volume), ctx.currentTime, 0.03);
  else if (!playing || playing.out || letGo) void playSound(kind, volume);
}

// ---- the ringer ----
let ringing: TimedBell | null = null;
const listeners = new Set<() => void>();
const setRinging = (b: TimedBell | null) => { ringing = b; listeners.forEach((f) => f()); };
export const useRinging = () =>
  useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => ringing);

export function stopRinging() {
  stopSound?.();
  setRinging(null);
}

async function notify(b: TimedBell) {
  if (!("Notification" in window) || Notification.permission !== "granted" || document.visibilityState === "visible") return;
  const reg = await navigator.serviceWorker?.getRegistration();
  // The tag matches the push alert's, so a phone that gets both shows one.
  await reg?.showNotification(b.title, {
    body: b.body, tag: `bell-${b.time}`, icon: `${import.meta.env.BASE_URL}icons/icon-192-v1.png`, badge: `${import.meta.env.BASE_URL}icons/badge-v1.png`,
  });
}

export function startRinger() {
  let last = Date.now();
  let queue: TimedBell[] = [];
  let made = "";
  // Students are looking at the classroom display, so the teacher's own duties stay quiet there.
  const onBoard = () => location.hash.startsWith("#/board");
  const kind = () => `${isoOf(new Date())}${onBoard()}`;
  const refill = () => {
    const today = isoOf(new Date());
    // From yesterday, so a bell at midnight isn't lost when the date changes.
    queue = upcomingBells(getData(), addDays(today, -1), 3, last, onBoard());
    made = kind();
  };
  refill();
  onData(refill);
  const check = () => {
    feelPulse();
    const now = Date.now();
    if (now < last || made !== kind()) {
      last = Math.min(last, now);
      refill();
    }
    const due = queue.filter((b) => b.time > last && b.time <= now);
    if (due.length) {
      queue = queue.filter((b) => b.time > now);
      const b = due[due.length - 1];
      // A laptop waking from sleep shouldn't ring for something long over.
      if (now - b.time < 90_000) {
        const s = getData().settings;
        const secs = s.insist && b.kind === "end" ? 60 : 0;
        setRinging(b);
        void playSound(b.kind === "warn" ? "chime" : s.sound, s.sound === "none" ? 0 : s.volume, secs);
        navigator.vibrate?.([300, 150, 300, 150, 300]);
        void notify(b);
        setTimeout(() => ringing === b && stopRinging(), (secs || 20) * 1000);
      }
    }
    last = now;
  };
  const plain = () => void setInterval(check, 500);
  try {
    const worker = new Worker(new URL("./tick.ts", import.meta.url), { type: "module" });
    worker.onmessage = check;
    worker.onerror = plain;
  } catch {
    plain();
  }
  document.addEventListener("visibilitychange", () => {
    if (ctx && document.visibilityState === "visible") unlockSound();
    check();
  });
  // Phones count the end of a touch as the tap, not its start.
  for (const e of ["mousedown", "touchend", "click", "keydown"]) window.addEventListener(e, unlockSound);
}
