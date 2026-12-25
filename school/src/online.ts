import { useSyncExternalStore } from "react";
import { newCode, newOwner, dropShort, saveShort, OnlineError } from "../../app/src/engine/online";
import type { School } from "./engine/types";

// The short staff links made on this device. They're kept apart from the school, so Undo can't lose one, and
// so they never go along in a copy sent to someone who's helping.

export interface Mine {
  school: string;
  name: string;
  code: string;
  /** Needed to update the link or turn it off. */
  owner: string;
  /** What's online now, to tell when the schedule has changed since. */
  sent: string;
  /** When it was last sent. */
  at: number;
}
const KEY = "ischeduledu:school-links";
const text = (x: unknown, most: number) => (typeof x === "string" ? x.slice(0, most) : "");
export function cleanLink(x: unknown): Mine | null {
  const r = (x ?? {}) as Record<string, unknown>;
  const m = { school: text(r.school, 40), name: text(r.name, 60), code: text(r.code, 9), owner: text(r.owner, 64), sent: text(r.sent, 200_000), at: typeof r.at === "number" ? r.at : 0 };
  return /^[0-9a-hjkmnp-tv-z]{4}-[0-9a-hjkmnp-tv-z]{4}$/.test(m.code) && /^[\w-]{20,64}$/.test(m.owner) ? m : null;
}
const load = (): Mine[] => {
  try { const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(raw) ? raw.flatMap((x) => cleanLink(x) ?? []) : []; } catch { return []; }
};
let all = load();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());
function put(next: Mine[]) {
  all = next.slice(0, 20);
  tell();
  try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
}
window.addEventListener("storage", (e) => { if (e.key === KEY) { all = load(); tell(); } });

const same = (a: string, b: string) => a.trim() !== "" && a.trim().toLowerCase() === b.trim().toLowerCase();
/** A school's link. One started over under the same name still has it. */
export const linkOf = (s: School): Mine | null => all.find((x) => x.school === s.id) ?? all.find((x) => same(x.name, s.name)) ?? null;
export const useLink = (s: School) => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => linkOf(s));

/** Keeps a link that came with a backup, unless this device has one. What's online may be newer than the backup. */
export const keepLink = (m: Mine) => { if (!all.some((x) => x.code === m.code || x.school === m.school)) put([{ ...m, sent: "" }, ...all]); };

/** Makes the short link, or updates the one there is. */
export async function goOnline(s: School, sent: string) {
  const old = linkOf(s);
  const m: Mine = { school: s.id, name: s.name, code: old?.code ?? newCode(), owner: old?.owner ?? newOwner(), sent, at: Date.now() };
  for (let tries = 0; ; tries++) {
    try { await saveShort(m.code, m.owner, sent); break; } catch (e) {
      // Another school has that code already. It's about as likely as winning the lottery.
      if (old || tries > 2 || !(e instanceof OnlineError) || e.status !== 409) throw e;
      m.code = newCode();
    }
  }
  if (!put([m, ...all.filter((x) => x.code !== m.code && x.school !== s.id)]) && !old) {
    await dropShort(m.code, m.owner).catch(() => {});
    all = all.filter((x) => x !== m);
    tell();
    throw new Error("This browser won't let the page save anything, so it couldn't keep the link. Check that you aren't in a private window.");
  }
}
export async function goOffline(m: Mine) {
  await dropShort(m.code, m.owner);
  put(all.filter((x) => x.code !== m.code));
}
