import { useSyncExternalStore } from "react";
import { toast } from "../../app/src/store";
import { cleanSchool } from "./engine/clean";
import { SAMPLE_SEED, sampleSchool } from "./engine/sample";
import { attempt } from "./engine/solve";
import type { School } from "./engine/types";

// The one school being worked on. It's kept in this browser, and every change can be undone until the page closes.

const KEY = "ischeduledu:school";
const MOST = 150;

let sample = false;
let failed = false;
let school: School | null = load();
let past: School[] = [];
let lastKey = "", lastAt = 0, timer = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

function load(): School | null {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    return text ? cleanSchool(JSON.parse(text)) : null;
  } catch {
    // Unreadable work is set aside, not overwritten, so it can still be recovered.
    try { if (text) localStorage.setItem(`${KEY}:damaged`, text); } catch { /* storage is blocked */ }
    return null;
  }
}

/** Saves a moment after the last change, so typing stays quick. */
function save() {
  clearTimeout(timer);
  timer = 0;
  if (sample) return;
  const was = failed;
  try {
    if (school) localStorage.setItem(KEY, JSON.stringify(school)); else localStorage.removeItem(KEY);
    failed = false;
  } catch { failed = true; }
  if (failed !== was) tell();
}
const soon = () => { if (!sample) { clearTimeout(timer); timer = window.setTimeout(save, 250); } };
window.addEventListener("pagehide", () => timer && save());
document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && timer && save());

// Two open tabs stay in step.
window.addEventListener("storage", (e) => {
  if (e.key !== KEY || sample) return;
  clearTimeout(timer);
  timer = 0;
  school = load();
  past = [];
  tell();
});

const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
export const useMaybeSchool = () => useSyncExternalStore(subscribe, () => school);
/** Only for pages that aren't shown without a school. */
export const useSchool = () => useMaybeSchool()!;
export const useSample = () => useSyncExternalStore(subscribe, () => sample);
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => failed);
export const useCanUndo = () => useSyncExternalStore(subscribe, () => past.length > 0);
export const getSchool = () => school;

/**
 * Makes a change that can be undone. key: changes with the same one in a row, like letters typed in a
 * box, are undone together. say: tells what happened, with Undo beside it.
 */
export function change(f: (s: School) => School, { key = "", say = "" }: { key?: string; say?: string } = {}) {
  if (!school) return;
  const next = f(school);
  if (next === school) return;
  const now = Date.now();
  if (!key || key !== lastKey || now - lastAt > 4000) past = [...past.slice(1 - MOST), school];
  lastKey = key;
  lastAt = now;
  school = next;
  soon();
  tell();
  if (say) toast(say, { label: "Undo", run: undo });
}
export function undo() {
  const before = past.pop();
  if (!before) return;
  past = [...past];
  lastKey = "";
  school = before;
  soon();
  tell();
}

/** Starts, opens or closes a whole school. What was here can still be brought back with Undo. */
export function open(next: School | null, say = "") {
  if (sample) { sample = false; past = []; school = load(); }
  const before = school;
  past = before ? [...past.slice(1 - MOST), before] : [];
  lastKey = "";
  school = next;
  save();
  tell();
  if (say) toast(say, before ? { label: "Undo", run: () => { school = before; past = []; save(); tell(); } } : undefined);
}

export function setSample(on: boolean) {
  if (on) { if (timer) save(); sample = true; const s = sampleSchool(); school = { ...s, lessons: attempt(s, {}, SAMPLE_SEED).lessons }; } else { sample = false; school = load(); }
  past = [];
  lastKey = "";
  tell();
}

// ---- small things about this device, not the school ----
const UI = "ischeduledu:school-ui";
export interface Ui { /** The step of the guide someone is on. */ step: number; /** Shown at the top of each page. */ guide: boolean }
let ui: Ui = { step: 0, guide: false };
try { const raw = JSON.parse(localStorage.getItem(UI) ?? "{}"); ui = { step: Number.isInteger(raw.step) && raw.step >= 0 && raw.step < 8 ? raw.step : 0, guide: raw.guide === true }; } catch { /* starts at the beginning */ }
export const useUi = () => useSyncExternalStore(subscribe, () => ui);
export function setUi(p: Partial<Ui>) {
  ui = { ...ui, ...p };
  try { localStorage.setItem(UI, JSON.stringify(ui)); } catch { /* it's only a place in the guide */ }
  tell();
}
