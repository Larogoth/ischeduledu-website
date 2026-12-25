import { siteStore } from "../lib/bells.mts";
import { saveCopy } from "../lib/staff.mts";

/** Makes, updates or turns off a school's short staff link. */
export default (req: Request) => saveCopy(req, siteStore("staff"), Date.now());
export const config = { path: "/api/staff/save", rateLimit: { windowSize: 60, windowLimit: 20, aggregateBy: ["ip", "domain"] } };
