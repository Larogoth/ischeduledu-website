import { useSyncExternalStore } from "react";
import { toast } from "./store";

// ---- updates ----
let checking: ServiceWorkerRegistration | undefined;
let wantsReload = false;

export function registerWorker() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  const offer = (w: ServiceWorker) =>
    toast("A new version is ready.", { label: "Update now", run: () => { wantsReload = true; w.postMessage("update"); } }, true);
  navigator.serviceWorker.addEventListener("controllerchange", () => wantsReload && location.reload());
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((reg) => {
    checking = reg;
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w?.addEventListener("statechange", () => w.state === "installed" && navigator.serviceWorker.controller && offer(w));
    });
    setInterval(() => void reg.update().catch(() => {}), 60 * 60 * 1000);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void reg.update().catch(() => {}));
  }).catch(() => {});
}

export async function checkForUpdate() {
  if (!checking) return toast("You're using the newest version.");
  try {
    await checking.update();
    if (!checking.installing && !checking.waiting) toast("You're using the newest version.");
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
