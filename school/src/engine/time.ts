import { formatRange } from "../../../app/src/engine/time";

/** "8:05 – 8:50". On a page full of times, AM and PM only get in the way. */
export const brief = (x: { start: number; end: number }, h24: boolean) => formatRange(x.start, x.end, h24).replace(/ (AM|PM)/g, "");
