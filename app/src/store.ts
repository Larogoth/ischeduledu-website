import { useSyncExternalStore } from "react";
import { cleanData, emptyData, sampleData } from "./engine/defaults";
import { isoOf, minutesNow } from "./engine/time";
import type { Data, Schedule } from "./engine/types";

const KEY = "ischeduledu:data";

let demo = false;
let saveFailed = false;
let data: Data = load();
const listeners = new Set<() => void>();

function load(): Data {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    return text ? cleanData(JSON.parse(text)) : emptyData();
  } catch {
    // Unreadable data is set aside, not overwritten, so it can still be recovered.
    try {
      if (text) localStorage.setItem(`${KEY}:damaged`, text);
    } catch { /* storage is blocked */ }
    return emptyData();
  }
}

function commit(next: Data) {
  data = next;
  if (!demo) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      saveFailed = false;
    } catch {
      saveFailed = true;
    }
  }
  listeners.forEach((f) => f());
}

// Two open tabs stay in step.
window.addEventListener("storage", (e) => {
  if (e.key === KEY && !demo) {
    data = load();
    listeners.forEach((f) => f());
  }
});

const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
export const useData = () => useSyncExternalStore(subscribe, () => data);
export const useDemo = () => useSyncExternalStore(subscribe, () => demo);
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => saveFailed);
export const getData = () => data;
export const isDemo = () => demo;
export const onData = subscribe;

export const update = (patch: Partial<Data> | ((d: Data) => Partial<Data>)) =>
  commit({ ...data, ...(typeof patch === "function" ? patch(data) : patch) });

/** Same as update, but offers Undo. */
export function updateWithUndo(message: string, patch: Parameters<typeof update>[0]) {
  const before = data;
  update(patch);
  toast(message, { label: "Undo", run: () => commit(before) });
}

export function setDemo(on: boolean) {
  demo = on;
  dropUndo();
  if (on) {
    const now = new Date();
    data = sampleData(isoOf(now), minutesNow(now));
    listeners.forEach((f) => f());
  } else {
    data = load();
    listeners.forEach((f) => f());
  }
}

export const replaceAll = (raw: unknown) => {
  demo = false;
  dropUndo();
  commit(cleanData(raw));
};

export function uniqueName(name: string, except?: string): string {
  const taken = new Set(data.schedules.filter((s) => s.id !== except).map((s) => s.name.toLowerCase()));
  let n = name.trim() || "Schedule";
  for (let i = 2; taken.has(n.toLowerCase()); i++) n = `${name.trim() || "Schedule"} ${i}`;
  return n;
}

export function saveSchedule(s: Schedule): Schedule {
  const saved = { ...s, name: uniqueName(s.name, s.id) };
  update((d) => ({
    schedules: d.schedules.some((x) => x.id === s.id)
      ? d.schedules.map((x) => (x.id === s.id ? saved : x))
      : [...d.schedules, saved],
  }));
  return saved;
}

/** Removes a schedule everywhere it is used: weekdays, rotation letters and single dates. */
export function deleteSchedule(id: string) {
  const name = data.schedules.find((s) => s.id === id)?.name ?? "Schedule";
  updateWithUndo(`Deleted ${name}`, (d) => ({
    schedules: d.schedules.filter((s) => s.id !== id),
    week: d.week.map((w) => (w.plan === id ? { ...w, plan: null } : w)),
    rotation: { ...d.rotation, plans: Object.fromEntries(Object.entries(d.rotation.plans).map(([k, v]) => [k, v === id ? null : v])) },
    swaps: Object.fromEntries(Object.entries(d.swaps).filter(([, v]) => v !== id)),
  }));
}

// ---- toasts ----
export interface Toast { id: number; text: string; action?: { label: string; run: () => void }; sticky?: boolean }
let toasts: Toast[] = [];
let nextId = 1;
const toastListeners = new Set<() => void>();
const emit = () => toastListeners.forEach((f) => f());
export const useToasts = () =>
  useSyncExternalStore((f) => (toastListeners.add(f), () => void toastListeners.delete(f)), () => toasts);
export const dismissToast = (id: number) => { toasts = toasts.filter((t) => t.id !== id); emit(); };
/** An Undo from the sample must never be put over real schedules, or an old one over a restored backup. */
const dropUndo = () => { toasts = toasts.filter((t) => t.sticky); emit(); };
export function toast(text: string, action?: Toast["action"], sticky = false, ms = action ? 8000 : 4000) {
  const id = nextId++;
  toasts = [...toasts.filter((t) => t.sticky && t.text !== text).slice(-1), { id, text, action, sticky }];
  emit();
  if (!sticky) setTimeout(() => dismissToast(id), ms);
}
