import { siteStore } from "../lib/bells.mts";
import { tidyCopies } from "../lib/staff.mts";

/** Once a month, throws away staff links nobody has used for a year. */
export default () => tidyCopies(siteStore("staff"), Date.now());
export const config = { schedule: "@monthly" };
