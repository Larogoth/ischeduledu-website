import { upcomingBells } from "./engine/bells";
import { isoOf } from "./engine/time";
import { getData, isDemo, onData } from "./store";

// Bells for a closed app or locked phone. The server only learns *when* to wake this device: the
// words shown on screen stay here, in a cache the service worker reads.

const API = "/.netlify/functions/bells";
const DAYS = 14;
const FLAG = "ischeduledu:push";

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const pushOn = () => { try { return localStorage.getItem(FLAG) === "1"; } catch { return false; } };

let keyPromise: Promise<string | null> | null = null;
/** The server's public key, or null when this site isn't set up to send alerts. */
export const pushKey = () =>
  (keyPromise ??= fetch(API)
    .then(async (r) => (r.ok && r.headers.get("content-type")?.includes("json") ? ((await r.json()).key as string) || null : null))
    .catch(() => null)
    .then((k) => { if (!k) keyPromise = null; return k; }));

const bytes = (b64: string) =>
  Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function send(method: string, body: unknown) {
  const r = await fetch(API, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Alert server answered ${r.status}`);
}

export async function syncBells() {
  if (!pushOn() || isDemo()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const bells = upcomingBells(getData(), isoOf(new Date()), DAYS, Date.now());
  const words = Object.fromEntries(bells.map((b) => [b.time, { title: b.title, body: b.body }]));
  const cache = await caches.open("bell-words");
  await cache.put("/app/bell-words.json", new Response(JSON.stringify(words)));
  await send("PUT", { subscription: sub.toJSON(), bells: bells.map((b) => b.time) });
}

export async function turnPushOn() {
  const key = await pushKey();
  if (!key) throw new Error("This site isn't set up to send alerts yet.");
  const reg = await navigator.serviceWorker.ready;
  await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  localStorage.setItem(FLAG, "1");
  try {
    await syncBells();
  } catch (e) {
    localStorage.removeItem(FLAG);
    throw e;
  }
}

export async function turnPushOff() {
  localStorage.removeItem(FLAG);
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await send("DELETE", { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe();
}

export function keepBellsInStep() {
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = window.setTimeout(() => void syncBells().catch(() => {}), 2500); };
  onData(later);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && later());
  later();
}
