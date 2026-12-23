import webpush from "web-push";
import { ringDue, siteStore } from "../lib/bells.mts";

/** Wakes the devices with a bell now. The every-minute schedule is set in netlify.toml. */
export default async () => {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_CONTACT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return;
  webpush.setVapidDetails(VAPID_CONTACT || "https://ischeduledu.app", VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  await ringDue(siteStore(), Date.now(), (device, at) =>
    webpush.sendNotification(device, JSON.stringify({ at }), { TTL: 300, urgency: "high" }));
};
