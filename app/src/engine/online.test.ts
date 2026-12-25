import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openCopy, saveCopy, tidyCopies } from "../../../netlify/lib/staff.mts";
import type { Store } from "../../../netlify/lib/bells.mts";
import { dropShort, newCode, newOwner, openShort, saveShort, shortIn, shortLink } from "./online";

vi.setConfig({ testTimeout: 30_000 }); // making a key is slow on purpose
const NOW = Date.UTC(2026, 7, 10);
let m: Map<string, unknown>, store: Store, sent: string[], now: number;
const call = async (path: string, init: RequestInit = {}) => {
  sent.push(`${path} ${init.body ?? ""}`);
  return (path.startsWith("/api/staff/save") ? saveCopy : openCopy)(new Request(`https://x.test${path}`, init), store, now);
};
beforeEach(() => {
  if (!globalThis.crypto) vi.stubGlobal("crypto", webcrypto); // Node 18
  m = new Map();
  store = { get: async (k) => m.get(k) ?? null, set: async (k, v) => m.set(k, v), delete: async (k) => m.delete(k), list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)) };
  sent = [];
  now = NOW;
  vi.stubGlobal("fetch", call);
});
afterEach(() => { vi.unstubAllGlobals(); });

it("makes, opens, updates and turns off a short link", async () => {
  const code = newCode(), owner = newOwner();
  expect(code).toMatch(/^[0-9a-hjkmnp-tv-z]{4}-[0-9a-hjkmnp-tv-z]{4}$/);
  await saveShort(code, owner, "school=first");
  expect(await openShort(code)).toBe("school=first");
  await saveShort(code, owner, "school=second");
  expect(await openShort(code)).toBe("school=second");
  await expect(saveShort(code, newOwner(), "school=mine")).rejects.toMatchObject({ status: 409 });
  await expect(dropShort(code, newOwner())).rejects.toMatchObject({ status: 409 });
  expect(await openShort(code)).toBe("school=second");
  await dropShort(code, owner);
  await dropShort(code, owner); // twice is fine
  await expect(openShort(code)).rejects.toThrow(/turned off/);
});

it("never sends the code, the owner's half to readers, or anything readable", async () => {
  const code = "k7pm-2qxd", owner = newOwner();
  await saveShort(code, owner, "school=Mrs. Diaz");
  await openShort(code);
  const online = JSON.stringify([...m]);
  for (const secret of [code, code.replace("-", ""), "Diaz"]) {
    expect(sent.join()).not.toContain(secret);
    expect(online).not.toContain(secret);
  }
  expect(online).not.toContain(owner);
  // The same schedule looks different each time it's sent.
  const first = online;
  await saveShort(code, owner, "school=Mrs. Diaz");
  expect(JSON.stringify([...m])).not.toBe(first);
  // Links that were already sent have to keep opening.
  expect([...m.keys()].find((k) => k.startsWith("link/"))).toBe("link/26cf80abbc02d7128676ead86756c668");
});

it("doesn't open a copy that was tampered with", async () => {
  const code = newCode();
  await saveShort(code, newOwner(), "school=one");
  const key = [...m.keys()].find((k) => k.startsWith("link/"))!, copy = m.get(key) as { data: string };
  m.set(key, { ...copy, data: `${copy.data.slice(0, -2)}${copy.data.endsWith("AA") ? "BB" : "AA"}` });
  await expect(openShort(code)).rejects.toThrow(/didn't open/);
});

it("finds a link in a message, and forgives how it was typed", () => {
  const code = "k7pm-2qxd";
  for (const t of ["https://ischeduledu.app/s#k7pm-2qxd", "ischeduledu.app/s/#K7PM-2QXD", "Here's our schedule: ischeduledu.app/s#k7pm-2qxd. Pick your name.", "s=k7pm-2qxd", "K7PM 2QXD", "k7pm2qxd", "https://ischeduledu.app/app/#k7pm-2qxd", "https://ischeduledu.app/app/#/import?s=k7pm-2qxd"])
    expect(shortIn(t), t).toEqual({ code, who: "" });
  expect(shortIn("ischeduledu.app/s#oo1l-2qxd")?.code).toBe("0011-2qxd");
  expect(shortIn("https://ischeduledu.app/s#k7pm-2qxd/diaz-lee")).toEqual({ code, who: "diaz-lee" });
  expect(shortLink({ code, who: "diaz-lee" }, "https://ischeduledu.app")).toBe("https://ischeduledu.app/s#k7pm-2qxd/diaz-lee");
  for (const t of ["", "hello", "https://ischeduledu.app/s#k7pm", "https://ischeduledu.app/s#k7pm-2qxdd", "https://ischeduledu.app/import?data=k7pm2qxd", "Regular day 8:00"]) expect(shortIn(t), t).toBeNull();
});

it("turns away anything that isn't a link's copy", async () => {
  const id = "a".repeat(32), owner = "b".repeat(32), data = "c".repeat(40);
  const put = async (body: unknown, method = "PUT") => (await call("/api/staff/save", { method, body: typeof body === "string" ? body : JSON.stringify(body) })).status;
  expect(await put({ id, owner, data })).toBe(204);
  for (const bad of ["not json", "null", { id: "../x", owner, data }, { id, owner: "short", data }, { id, owner, data: "<script>" }, { id, owner }, { id: [id], owner, data }]) expect(await put(bad), JSON.stringify(bad)).toBe(400);
  expect(await put({ id, owner, data: "c".repeat(200_000) })).toBe(413);
  expect(await put({ id, owner, data }, "POST")).toBe(405);
  expect((await call("/api/staff?id=../../x")).status).toBe(400);
  expect((await call(`/api/staff?id=${id}`, { method: "POST" })).status).toBe(405);
  expect((await call(`/api/staff?id=${"d".repeat(32)}`)).status).toBe(404);
});

it("throws away links nobody used for a year, and only those", async () => {
  const day = 86_400_000, codes = [newCode(), newCode()], owner = newOwner();
  for (const c of codes) await saveShort(c, owner, "school=one");
  now += 200 * day;
  await openShort(codes[0]);
  await tidyCopies(store, now);
  expect([...m.keys()].filter((k) => k.startsWith("link/"))).toHaveLength(2);
  now = NOW + 400 * day;
  await tidyCopies(store, now);
  expect(await openShort(codes[0])).toBe("school=one");
  await expect(openShort(codes[1])).rejects.toThrow(/turned off/);
  await dropShort(codes[0], owner);
  await tidyCopies(store, now);
  expect(m.size).toBe(0);
  await saveShort(codes[0], owner, "school=one");
  now += 500 * day;
  await tidyCopies(store, now);
  expect(m.size).toBe(0);
});

it("says what went wrong in plain words", async () => {
  vi.stubGlobal("navigator", { onLine: false });
  vi.stubGlobal("fetch", async () => { throw new TypeError("Failed to fetch"); });
  await expect(openShort("k7pm-2qxd")).rejects.toMatchObject({ again: true, message: "There's no internet right now. Connect and try again." });
  vi.stubGlobal("fetch", async () => new Response(null, { status: 429 }));
  await expect(openShort("k7pm-2qxd")).rejects.toThrow(/A lot of people/);
});
