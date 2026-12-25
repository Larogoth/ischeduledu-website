// The mark: an apple cut like a clock. The bright slice between the hands is "this period".
// Run `node app/brand/logo.mjs` to redraw every icon from this one source.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APPLE, CENTER as C, hand as at, slicePath } from "../src/ui/apple.ts";
import { CLOCK, DOOR, HANDS, HOUSE, LEAF, POLE, ROOF, SLICE, WINDOWS } from "../../school/src/ui/schoolhouse.ts";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../public/icons");
export function apple({ body = "#E5342B", slice = "#FFD02E", hands = "#FFFFFF", leaf = "#1E9E5A", stem = "#16182B", from = 0, to = 120 } = {}) {
  return `<defs><clipPath id="a"><path d="${APPLE}"/></clipPath></defs>
  <path d="M258 172C254 138 262 104 288 82" fill="none" stroke="${stem}" stroke-width="22" stroke-linecap="round"/>
  <path d="M248 118C196 122 158 96 150 44C204 38 244 66 248 118Z" fill="${leaf}"/>
  <path d="${APPLE}" fill="${body}"/>
  <path clip-path="url(#a)" d="${slicePath(from, to)}" fill="${slice}"/>
  <path d="M${at(from, 112)}L${C.join(" ")}L${at(to, 84)}" fill="none" stroke="${hands}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${C[0]}" cy="${C[1]}" r="25" fill="${hands}"/>`;
}
const wrap = (inner, { bg, radius = 0, scale = 1, size = 512, dy = 0 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${bg ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${bg}"/>` : ""}` +
  `<g transform="translate(${256 - 256 * scale} ${256 - 250 * scale + dy * scale}) scale(${scale})">${inner}</g></svg>`;

const SKY = "#A9DDFF";
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "logo.svg"), wrap(apple()));

const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch();
const shot = async (name, svg, px, dir = out) => {
  const p = await b.newPage({ viewport: { width: px, height: px } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`);
  await p.screenshot({ path: join(dir, name), omitBackground: true });
  await p.close();
};
const rounded = wrap(apple(), { bg: SKY, radius: 112, scale: 0.86 });
const full = wrap(apple(), { bg: SKY, scale: 0.8 });
await shot("icon-192-v1.png", rounded, 192);
await shot("icon-512-v1.png", rounded, 512);
await shot("icon-1024-v1.png", full, 1024);
await shot("maskable-512-v1.png", wrap(apple(), { bg: SKY, scale: 0.66 }), 512);
await shot("apple-touch-v1.png", full, 180);
await shot("favicon-32-v1.png", rounded, 32);
const mono = { body: "#fff", slice: "#fff", hands: "#000", leaf: "#fff", stem: "#fff" };
await shot("badge-v1.png", wrap(apple(mono)).replace('fill="#000"', 'fill="#fff"'), 96);

// The school schedule maker's own mark, also drawn by school/src/ui/logo.tsx.
const school = `<path d="${POLE}" fill="none" stroke="#16182B" stroke-width="18" stroke-linecap="round"/><path d="${LEAF}" fill="#1E9E5A"/>
  <path d="${HOUSE}" fill="#E5342B" stroke="#E5342B" stroke-width="22" stroke-linejoin="round"/>
  <path d="${ROOF}" fill="none" stroke="#16182B" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${CLOCK.x}" cy="${CLOCK.y}" r="${CLOCK.r}" fill="#fff"/><path d="${SLICE}" fill="#FFD02E"/>
  <path d="${HANDS}" fill="none" stroke="#16182B" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${DOOR}" fill="#fff"/>${WINDOWS.map((x) => `<rect x="${x}" y="384" width="52" height="50" rx="10" fill="#FFD02E"/>`).join("")}`;
const schoolOut = join(here, "../../school/icons");
mkdirSync(schoolOut, { recursive: true });
const house = (o) => wrap(school, { bg: SKY, dy: 9, ...o });
await shot("school-32-v1.png", house({ radius: 112, scale: 0.94 }), 32, schoolOut);
await shot("school-192-v1.png", house({ radius: 112, scale: 0.86 }), 192, schoolOut);
await shot("school-512-v1.png", house({ radius: 112, scale: 0.86 }), 512, schoolOut);
await shot("school-touch-v1.png", house({ scale: 0.84 }), 180, schoolOut);
await shot("school-maskable-512-v1.png", house({ scale: 0.66 }), 512, schoolOut);
await b.close();
