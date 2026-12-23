import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";

export interface Device { endpoint: string; keys: { p256dh: string; auth: string } }
interface Saved { device: Device; bells: number[] }

/** The few storage calls this needs, so tests can use a plain Map. */
export interface Store {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<unknown>;
  delete(key: string): Promise<unknown>;
  list(prefix: string): Promise<string[]>;
}

export function siteStore(): Store {
  const s = getStore({ name: "bells", consistency: "strong" });
  return {
    get: (k) => s.get(k, { type: "json" }),
    set: (k, v) => s.setJSON(k, v),
    delete: (k) => s.delete(k),
    list: async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key),
  };
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_BELLS = 1500;
/** Real push services only: the server must never be talked into calling some other address. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

const idOf = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex").slice(0, 32);
const slot = (at: number, id: string) => `due/${Math.floor(at / MINUTE)}/${id}`;

export function readRequest(body: unknown, now: number): Saved | null {
  const { subscription: s, bells } = (body ?? {}) as { subscription?: Device; bells?: unknown };
  if (typeof s?.endpoint !== "string" || typeof s.keys?.p256dh !== "string" || typeof s.keys?.auth !== "string") return null;
  if (s.endpoint.length > 1000 || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return null;
  let url: URL;
  try {
    url = new URL(s.endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || !PUSH_HOSTS.some((h) => h.test(url.hostname))) return null;
  if (!Array.isArray(bells) || bells.length > MAX_BELLS) return null;
  if (!bells.every((b) => Number.isInteger(b) && b > now - MINUTE && b < now + 16 * DAY)) return null;
  return { device: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, bells: [...new Set(bells)] };
}

async function each<T>(items: T[], run: (t: T) => Promise<unknown>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(25, queue.length) }, async () => {
    for (let t = queue.shift(); t !== undefined; t = queue.shift()) await run(t);
  }));
}

export async function saveDevice(store: Store, next: Saved) {
  const id = idOf(next.device.endpoint);
  const old = new Set(((await store.get(`device/${id}`)) as Saved | null)?.bells ?? []);
  const now = new Set(next.bells);
  // The device first: a bell without a device is skipped, never sent somewhere wrong.
  await store.set(`device/${id}`, next);
  await each([...old].filter((b) => !now.has(b)), (b) => store.delete(slot(b, id)));
  await each([...now].filter((b) => !old.has(b)), (b) => store.set(slot(b, id), b));
}

export async function forgetDevice(store: Store, endpoint: string) {
  const id = idOf(endpoint);
  const old = (await store.get(`device/${id}`)) as Saved | null;
  await store.delete(`device/${id}`);
  if (old) await each(old.bells, (b) => store.delete(slot(b, id)));
}

/** Rings this minute's bells, plus any the last few runs missed. */
export async function ringDue(store: Store, now: number, send: (d: Device, at: number) => Promise<unknown>) {
  const minute = Math.floor(now / MINUTE);
  // All at once: this runs every minute, and the host charges for the time it takes.
  const due = await Promise.all([3, 2, 1, 0].map((ago) => store.list(`due/${minute - ago}/`)));
  for (const keys of due) {
    await each(keys, async (key) => {
      const id = key.split("/")[2];
      const [saved, at] = await Promise.all([store.get(`device/${id}`) as Promise<Saved | null>, store.get(key)]);
      // Deleted before sending, so an overlapping run can't ring the same bell twice.
      await store.delete(key);
      if (!saved || typeof at !== "number") return;
      try {
        await send(saved.device, at);
      } catch (e) {
        const gone = [404, 410].includes((e as { statusCode?: number }).statusCode ?? 0);
        if (gone) await forgetDevice(store, saved.device.endpoint);
        else console.error("Bell not delivered:", (e as { statusCode?: number }).statusCode ?? (e as Error).message);
      }
    });
  }
}
