import { siteStore } from "../lib/bells.mts";
import { openCopy } from "../lib/staff.mts";

/** Opens a school's short staff link. A whole school can share one address, so the limit is roomy. */
export default (req: Request) => openCopy(req, siteStore("staff"), Date.now());
export const config = { path: "/api/staff", rateLimit: { windowSize: 60, windowLimit: 300, aggregateBy: ["ip", "domain"] } };
