// Short staff links, like ischeduledu.app/s#k7pm-2qxd. The schedule is locked on this device and only the locked
// copy goes online. The code after the # makes both the key and the place it's kept, and it's never sent, so
// nobody can open the copy without the link. The other half is in netlify/lib/staff.mts.

/** No i, l, o or u, which are easy to misread. */
const LETTERS = "0123456789abcdefghjkmnpqrstvwxyz";
/** Makes guessing slow. Changing it, or either word below, breaks every link already sent. */
const ROUNDS = 600_000;

export const newCode = () => {
  const c = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => LETTERS[x & 31]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
};
/** Only the device that made a link has this, and it's needed to change it or turn it off. */
export const newOwner = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");

/** "K7PM 2QXD" → "k7pm-2qxd". Someone who types an o or an l meant 0 or 1. */
function tidy(text: string): string | null {
  const c = text.toLowerCase().replace(/[\s-]/g, "").replace(/o/g, "0").replace(/[il]/g, "1");
  return c.length === 8 && [...c].every((x) => LETTERS.includes(x)) ? `${c.slice(0, 4)}-${c.slice(4)}` : null;
}
export interface Short { code: string; /** The end of a link for one person: "adams" */ who: string }
/** Finds a short link, with or without a message around it. A code by itself counts too. */
export function shortIn(text: string): Short | null {
  const link = /(?:\/(?:s|app)\/?#|(?:^|[?&])s=)([a-z0-9]{4}-?[a-z0-9]{4})(?:\/([a-z0-9-]*))?(?![\w-])/i.exec(text);
  const code = tidy(link ? link[1] : /^\s*[a-z0-9]{4}[\s-]?[a-z0-9]{4}\s*$/i.test(text) ? text : "");
  return code ? { code, who: link?.[2]?.toLowerCase() ?? "" } : null;
}
export const shortLink = ({ code, who }: Short, origin = location.origin) => `${origin}/s#${code}${who && `/${who}`}`;

const bytes = (s: string) => new TextEncoder().encode(s);
const toText = (b: Uint8Array) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const toBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Where a code's copy is kept, and the key to it. Neither one gives away the other, or the code. */
async function keysOf(code: string): Promise<{ id: string; key: CryptoKey }> {
  const c = crypto.subtle;
  const slow = await c.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes("iSchedulEDU staff link"), iterations: ROUNDS }, await c.importKey("raw", bytes(code), "PBKDF2", false, ["deriveBits"]), 256);
  const root = await c.importKey("raw", slow, "HKDF", false, ["deriveBits", "deriveKey"]);
  const part = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: bytes(info) });
  const id = new Uint8Array(await c.deriveBits(part("place"), root, 128));
  return { id: Array.from(id, (x) => x.toString(16).padStart(2, "0")).join(""), key: await c.deriveKey(part("key"), root, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]) };
}

/** again: trying once more might work. */
export class OnlineError extends Error { constructor(message: string, public again = false, public status = 0) { super(message); } }
async function call(path: string, init?: RequestInit): Promise<Response> {
  let r: Response;
  try { r = await fetch(path, { cache: "no-store", ...init }); } catch {
    throw new OnlineError(navigator.onLine ? "Couldn't reach ischeduledu.app. Try again in a minute." : "There's no internet right now. Connect and try again.", true);
  }
  if (r.ok) return r;
  if (r.status === 429) throw new OnlineError("A lot of people are doing that right now. Try again in a minute.", true, 429);
  throw new OnlineError("Something went wrong at ischeduledu.app. Try again in a minute.", true, r.status);
}

/** What a school put behind a code. */
export async function openShort(code: string): Promise<string> {
  const { id, key } = await keysOf(code);
  try {
    const { data } = (await (await call(`/api/staff?id=${id}`)).json()) as { data: string };
    const all = toBytes(data);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12) }, key, all.subarray(12)));
  } catch (e) {
    if (e instanceof OnlineError && e.status !== 404) throw e;
    if (e instanceof OnlineError) throw new OnlineError("That link was turned off, or part of it is wrong. Ask your school for the right one.");
    throw new OnlineError("That link didn't open. Try again in a minute.", true);
  }
}
const send = async (method: "PUT" | "DELETE", body: object) => { await call("/api/staff/save", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); };
/** Puts a schedule behind a code, or replaces the one that's there. */
export async function saveShort(code: string, owner: string, text: string) {
  const { id, key } = await keysOf(code);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes(text)));
  const all = new Uint8Array(12 + locked.length);
  all.set(iv);
  all.set(locked, 12);
  await send("PUT", { id, owner, data: toText(all) });
}
export async function dropShort(code: string, owner: string) {
  await send("DELETE", { id: (await keysOf(code)).id, owner });
}
