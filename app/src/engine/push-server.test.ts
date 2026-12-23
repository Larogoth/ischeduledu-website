import { expect, it } from "vitest";
import { forgetDevice, readRequest, ringDue, saveDevice, type Device, type Store } from "../../../netlify/lib/bells.mts";

const memory = () => {
  const m = new Map<string, unknown>();
  const store: Store = {
    get: async (k) => m.get(k) ?? null, set: async (k, v) => m.set(k, v), delete: async (k) => m.delete(k),
    list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)),
  };
  return { m, store };
};
const device: Device = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "p", auth: "a" } };
const T = Date.UTC(2026, 8, 14, 13, 45);

it("rings on time, once, and catches up after a missed run", async () => {
  const { m, store } = memory();
  await saveDevice(store, { device, bells: [T, T + 60_000, T + 3_600_000] });
  const sent: number[] = [];
  const send = async (_: Device, at: number) => sent.push(at);
  await ringDue(store, T - 60_000, send);
  expect(sent).toEqual([]);
  await ringDue(store, T + 61_000, send);
  await ringDue(store, T + 65_000, send);
  expect(sent).toEqual([T, T + 60_000]);
  expect([...m.keys()].filter((k) => k.startsWith("due/"))).toHaveLength(1);
});
it("drops bells when the plan changes, the device leaves, or the service says it's gone", async () => {
  const { m, store } = memory();
  await saveDevice(store, { device, bells: [T, T + 60_000] });
  await saveDevice(store, { device, bells: [T + 60_000] });
  const sent: number[] = [];
  await ringDue(store, T, async (_, at) => sent.push(at));
  expect(sent).toEqual([]);
  await ringDue(store, T + 60_000, async () => { throw Object.assign(new Error(), { statusCode: 410 }); });
  expect(m.size).toBe(0);
  await saveDevice(store, { device, bells: [T] });
  await forgetDevice(store, device.endpoint);
  expect(m.size).toBe(0);
});
it("only accepts real push services and sensible times", () => {
  const ok = (endpoint: string, bells: unknown = [T]) => readRequest({ subscription: { ...device, endpoint }, bells }, T - 1000) !== null;
  expect(ok(device.endpoint)).toBe(true);
  expect(ok("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
  for (const bad of ["http://fcm.googleapis.com/x", "https://169.254.169.254/", "https://fcm.googleapis.com.evil.com/", "https://evilpush.apple.com/", "https://fcm.googleapis.com:8443/x", "nope"])
    expect(ok(bad), bad).toBe(false);
  expect(ok(device.endpoint, [T + 40 * 864e5])).toBe(false);
  expect(ok(device.endpoint, Array(2000).fill(T))).toBe(false);
  expect(ok(device.endpoint, ["x"])).toBe(false);
});
