/** The logo's outline and the point its clock hands turn on, in a 512 x 512 box. */
export const APPLE =
  "M256 168C232 142 194 128 158 134C98 144 66 196 66 262C66 362 130 456 196 456C220 456 234 444 256 444C278 444 292 456 316 456C382 456 446 362 446 262C446 196 414 144 354 134C318 128 280 142 256 168Z";
export const CENTER = [256, 294] as const;
/** A point `r` away from the center at a clock angle: 0 is 12 o'clock. */
export const hand = (deg: number, r: number) =>
  [CENTER[0] + r * Math.sin((deg * Math.PI) / 180), CENTER[1] - r * Math.cos((deg * Math.PI) / 180)].map((n) => n.toFixed(1)).join(" ");
/** The slice between two hands. Drawn far past the apple's edge and clipped to it. */
export const slicePath = (from: number, to: number) => {
  const steps = Math.max(2, Math.ceil((to - from) / 45));
  return `M${CENTER.join(" ")}${Array.from({ length: steps + 1 }, (_, i) => `L${hand(from + ((to - from) * i) / steps, 460)}`).join("")}Z`;
};
