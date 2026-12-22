import { saveDevice, forgetDevice, readRequest, siteStore } from "../lib/bells.mts";

/** GET: the public key, 503 when alerts aren't set up. PUT: when to wake a device. DELETE: stop. */
export default async (req: Request): Promise<Response> => {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key || !process.env.VAPID_PRIVATE_KEY) return Response.json({ error: "not set up" }, { status: 503 });
  if (req.method === "GET") return Response.json({ key }, { headers: { "cache-control": "public, max-age=300" } });
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > 40_000) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (req.method === "DELETE") {
    const endpoint = (body as { endpoint?: unknown })?.endpoint;
    if (typeof endpoint !== "string") return new Response(null, { status: 400 });
    await forgetDevice(siteStore(), endpoint);
    return new Response(null, { status: 204 });
  }
  if (req.method !== "PUT") return new Response(null, { status: 405 });
  const input = readRequest(body, Date.now());
  if (!input) return new Response(null, { status: 400 });
  await saveDevice(siteStore(), input);
  return new Response(null, { status: 204 });
};
