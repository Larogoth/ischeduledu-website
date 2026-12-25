import { useSyncExternalStore } from "react";
import { toast } from "./store";

// ---- updates ----
// The copy on the screen is compared with the one on the server. Asking the service worker isn't enough:
// it can already be up to date, say from Safari, while a Home Screen app that's still open shows an old copy.
const mine = /^[0-9a-f]{12}$/.exec(document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content ?? "")?.[0] ?? "";
export const version = mine.slice(0, 6);
let offered = "";

async function newest(): Promise<string> {
  const r = await fetch(`${import.meta.env.BASE_URL}sw.js?now=${Date.now()}`, { cache: "no-store" });
  const v = r.ok ? /VERSION = "(\w+)"/.exec(await r.text())?.[1] : null;
  if (!v) throw new Error("No version found");
  return v;
}

function offer(v: string) {
  offered = v;
  toast("A new version is ready.", { label: "Update now", run: () => void moveTo(v) }, true);
}

/** Resolves once the worker is in charge, or false if it can't be. */
const takeOver = (w: ServiceWorker) =>
  new Promise<boolean>((done) => {
    const step = () => {
      if (w.state === "installed") w.postMessage("update");
      else if (w.state === "activated") done(true);
      else if (w.state === "redundant") done(false);
    };
    w.addEventListener("statechange", step);
    step();
    setTimeout(() => done(false), 15_000);
  });

let moving = false;
async function moveTo(v: string) {
  if (moving) return;
  moving = true;
  toast("Updating…", undefined, false, 20_000);
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update().catch(() => {});
    const w = reg?.installing ?? reg?.waiting;
    const ok = w ? await takeOver(w) : !!reg?.active;
    // Tried already and still old, or it can't install: clear the stored copy and load it fresh. Schedules are kept elsewhere.
    if (reg && (!ok || sessionStorage.getItem("updating") === v)) {
      await newest(); // only with the internet there to load it from
      await reg.unregister();
      for (const k of await caches.keys()) if (k.startsWith(`${import.meta.env.BASE_URL.slice(1, -1)}-`)) await caches.delete(k);
    }
    sessionStorage.setItem("updating", v);
  } catch { /* the reload below is still worth trying */ }
  location.reload();
}

/** Quietly, when the app opens, comes back to the front, or another window has updated. */
async function look() {
  try {
    const v = await newest();
    if (v === mine || v === offered || moving) return;
    // Fetch it first, so Update now is quick.
    await (await navigator.serviceWorker.getRegistration())?.update().catch(() => {});
    if (v !== offered) offer(v);
  } catch { /* offline: next time */ }
}

export function registerWorker() {
  if (!mine || !import.meta.env.PROD) return;
  if ("serviceWorker" in navigator) {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => void look());
  }
  setTimeout(() => void look(), 3000);
  setInterval(() => void look(), 60 * 60 * 1000);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void look());
}

export async function checkForUpdate() {
  try {
    const v = await newest();
    if (v === mine) toast("You're using the newest version.");
    else offer(v);
  } catch {
    toast("Couldn't check for updates. Are you offline?");
  }
}

// ---- installing ----
type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
let installer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const set = (e: InstallEvent | null) => { installer = e; listeners.forEach((f) => f()); };
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); set(e as InstallEvent); });
window.addEventListener("appinstalled", () => set(null));

export const useInstaller = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => installer);
export async function install() {
  await installer?.prompt();
  set(null);
}
export const isInstalled = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** iPhones and iPads only print web pages from Safari itself. In a Home Screen app, print() does nothing at all. */
export const canPrint = () => !isApple() || (!isInstalled() && /Version\//.test(navigator.userAgent));
