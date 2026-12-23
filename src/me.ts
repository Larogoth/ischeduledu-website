/** Who makes iSchedulEDU, as shown on the About page and the home page. */
export const NAME = "Bret May";

/** Pictures in public/, 960 × 1200 and 228 × 285 pixels. While they're empty, the pages leave no gap for them. */
export const PHOTO: string = "/bret-may-v1.webp";
export const PHOTO_SMALL: string = "/bret-may-small-v1.webp";

/** What Bret has taught, oldest first. `years` sets how tall each block is. */
export const TAUGHT: { what: string; long: string; years: number; color: string }[] = [
  { what: "7th grade math", long: "about 2½ years", years: 2.5, color: "#5BB8FF" },
  { what: "5th grade math", long: "10 or 11 years", years: 10.5, color: "#FF9A3D" },
  { what: "5th grade science, Pre-Algebra and Algebra 1", long: "1 year", years: 1, color: "#C08BFF" },
  { what: "4th grade math and 5th grade science", long: "1 year", years: 1, color: "#FF7B6E" },
  { what: "4th and 5th grade science", long: "a few weeks", years: 0, color: "#A5D843" },
  { what: "5th and 6th grade science", long: "now", years: 1, color: "#4CC38A" },
];
