import { useSyncExternalStore } from "react";
import { upcomingBells, type TimedBell } from "./engine/bells";
import { addDays, isoOf } from "./engine/time";
import type { Settings } from "./engine/types";
import { getData, onData } from "./store";

// Rings while the app is open. Bells for a closed app are in push.ts.

let ctx: AudioContext | null = null;
let ding: Promise<AudioBuffer> | null = null;
let stopSound: (() => void) | null = null;
let playing: { out: GainNode; since: number } | null = null;

/** Ears judge loudness by ratio, so a straight line would bunch all the change at the quiet end. */
const loudness = (volume: number) => volume ** 1.5;

/** Browsers only allow sound after a tap. It runs on every one: a phone call or a locked screen turns sound back off. */
export function unlockSound() {
  try {
    ctx ??= new AudioContext();
    if (!soundReady()) void ctx.resume().catch(() => {});
    ding ??= fetch(`${import.meta.env.BASE_URL}ding.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b));
    ding.catch(() => (ding = null));
  } catch { /* no audio on this device */ }
}
export const soundReady = () => ctx?.state === "running";

function strike(c: AudioContext, out: AudioNode, at: number, hz: number, secs: number, partials: [number, number][]) {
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

export async function playSound(kind: Settings["sound"], volume: number, forSeconds = 0) {
  stopSound?.();
  if (kind === "none") return;
  unlockSound();
  if (!ctx) return;
  const c = ctx;
  const out = c.createGain();
  out.gain.value = loudness(volume);
  playing = { out, since: Date.now() };
  out.connect(c.destination);
  let timer = 0;
  stopSound = () => {
    clearInterval(timer);
    out.gain.cancelScheduledValues(c.currentTime);
    out.gain.setTargetAtTime(0, c.currentTime, 0.03);
    setTimeout(() => out.disconnect(), 300);
    stopSound = null;
    playing = null;
  };
  const stop = stopSound; // kept from before the waits below, so a Stop pressed during them counts
  const buffer = kind === "ding" ? await ding?.catch(() => null) : null;
  if (stop !== stopSound) return;
  // Sound that can't play now would be saved up and ring minutes late, at the next tap. Drop it instead.
  if (!soundReady()) await Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 700))]);
  if (stop !== stopSound) return;
  if (!soundReady()) return stop();
  const once = () => {
    const t = c.currentTime + 0.02;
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
  playing = { out, since: Date.now() };
  once();
  if (forSeconds) {
    timer = window.setInterval(once, kind === "bell" ? 2600 : kind === "chime" ? 4200 : 5900);
    setTimeout(() => stop === stopSound && stop(), forSeconds * 1000);
  }
}

/** For the volume slider: changes the sound you're hearing, or plays one if it's quiet or has faded. */
export function previewVolume(kind: Settings["sound"], volume: number) {
  if (ctx && playing && Date.now() - playing.since < 2000) playing.out.gain.setTargetAtTime(loudness(volume), ctx.currentTime, 0.03);
  else void playSound(kind, volume);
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
  const refill = () => {
    const today = isoOf(new Date());
    // From yesterday, so a bell at midnight isn't lost when the date changes.
    queue = upcomingBells(getData(), addDays(today, -1), 3, last);
    made = today;
  };
  refill();
  onData(refill);
  const check = () => {
    const now = Date.now();
    if (now < last || made !== isoOf(new Date())) {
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
  for (const e of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(e, unlockSound);
}
