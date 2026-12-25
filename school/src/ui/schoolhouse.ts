/** The school maker's mark, in a 512 x 512 box: a schoolhouse with the app's slice and hands on its clock, and its leaf on the roof. */
export const HOUSE = "M106 452V250L256 128L406 250V452Z";
export const ROOF = "M68 258L256 106L444 258";
export const POLE = "M256 108C253 82 257 58 272 38";
export const LEAF = "M250 72C214 76 186 56 180 18C220 12 248 34 250 72Z";
export const DOOR = "M214 463V398a14 14 0 0 1 14-14h56a14 14 0 0 1 14 14V463Z";
/** Left edges of the two windows. */
export const WINDOWS = [134, 326];
const X = 256, Y = 266;
export const CLOCK = { x: X, y: Y, r: 76 };
const on = (deg: number, r: number) => `${(X + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(Y - r * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
/** 12 to 4, the same as on the apple. */
export const SLICE = `M${X} ${Y}L${on(0, CLOCK.r)}A${CLOCK.r} ${CLOCK.r} 0 0 1 ${on(120, CLOCK.r)}Z`;
export const HANDS = `M${on(0, 50)}L${X} ${Y}L${on(120, 38)}`;
