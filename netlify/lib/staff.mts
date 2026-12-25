import { createHash } from "node:crypto";
import type { Store } from "./bells.mts";

// The online half of a school's short staff link. What's kept here was locked in the maker's browser, and the
// key is in the part of the link after the #, which browsers never send. So this can store a copy and hand it
// back, but not read it.

interface Copy { data: string; /** Proves who may change it. Hashed, so a leak can't be used. */ owner: string }

const MOST = 120_000;
const ID = /^[0-9a-f]{32}$/, OWNER = /^[\w-]{20,64}$/, DATA = /^[\w-]{24,}$/;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const month = (at: number) => new Date(at).toISOString().slice(0, 7);
const plain = (status: number) => new Response(null, { status, headers: { "cache-control": "no-store" } });

/** Notes the month a link was last used, so forgotten ones can be thrown away. */
async function touch(store: Store, id: string, now: number) {
  const key = `used/${month(now)}/${id}`;
  if (!(await store.get(key))) await store.set(key, 1);
}

/** GET ?id=: the locked copy, or 404 when there isn't one. */
export async function openCopy(req: Request, store: Store, now: number): Promise<Response> {
  if (req.method !== "GET") return plain(405);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ID.test(id)) return plain(400);
  const copy = (await store.get(`link/${id}`)) as Copy | null;
  if (!copy) return plain(404);
  await touch(store, id, now);
  return new Response(JSON.stringify({ data: copy.data }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

/** PUT: keeps a copy, or replaces your own. DELETE: takes it away. 409 when it's someone else's. */
export async function saveCopy(req: Request, store: Store, now: number): Promise<Response> {
  if (req.method !== "PUT" && req.method !== "DELETE") return plain(405);
  let body: { id?: unknown; owner?: unknown; data?: unknown };
  try {
    const text = await req.text();
    if (text.length > MOST + 500) return plain(413);
    body = JSON.parse(text) ?? {};
  } catch {
    return plain(400);
  }
  const { id, owner, data } = body;
  if (typeof id !== "string" || !ID.test(id) || typeof owner !== "string" || !OWNER.test(owner)) return plain(400);
  const old = (await store.get(`link/${id}`)) as Copy | null;
  if (old && old.owner !== hash(owner)) return plain(409);
  if (req.method === "DELETE") {
    await store.delete(`link/${id}`);
    return plain(204);
  }
  if (typeof data !== "string" || data.length > MOST || !DATA.test(data)) return plain(400);
  await store.set(`link/${id}`, { data, owner: hash(owner) } satisfies Copy);
  await touch(store, id, now);
  return plain(204);
}

/** Deletes copies nobody has opened or updated for a year, and notes about ones that are gone. */
export async function tidyCopies(store: Store, now: number) {
  const last = new Map<string, string>();
  const keys = await store.list("used/"), here = new Set(await store.list("link/"));
  for (const k of keys) {
    const [, when, id] = k.split("/");
    if (when > (last.get(id) ?? "")) last.set(id, when);
  }
  const old = new Date(now);
  old.setUTCDate(1); // so going back a year from February 29 stays in February
  old.setUTCFullYear(old.getUTCFullYear() - 1);
  const cutoff = month(old.getTime());
  for (const k of keys) {
    const [, when, id] = k.split("/");
    const gone = last.get(id)! < cutoff;
    if (gone) await store.delete(`link/${id}`);
    if (gone || when !== last.get(id) || !here.has(`link/${id}`)) await store.delete(k);
  }
}
