import { useSyncExternalStore } from "react";
import { ask } from "./ui/dialogs";

const START = import.meta.env.BASE_URL === "/school/" ? "/start" : "/today";
const read = () => location.hash.replace(/^#/, "") || START;
let current = read();
let dirty: (() => boolean) | null = null;
const listeners = new Set<() => void>();

export const useRoute = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => current);
export const go = (path: string) => { location.hash = path; };
export const replace = (path: string) => { history.replaceState(null, "", `#${path}`); void onHash(); };

/** While set, leaving a page with unsaved edits asks first. Pages without edits never ask. */
export const guardLeaving = (f: (() => boolean) | null) => { dirty = f; };

async function onHash() {
  const target = read();
  if (target === current) return;
  if (dirty?.()) {
    history.pushState(null, "", `#${current}`);
    if (!(await ask({ title: "Leave without saving?", body: "Your changes to this schedule will be lost.", yes: "Leave", no: "Keep editing", danger: true }))) return;
    dirty = null;
    history.replaceState(null, "", `#${target}`);
  }
  current = target;
  listeners.forEach((f) => f());
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => void onHash());
window.addEventListener("beforeunload", (e) => { if (dirty?.()) e.preventDefault(); });
