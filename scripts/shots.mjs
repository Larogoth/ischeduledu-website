// Takes every picture of the app used on the website. Build and serve dist/ first, then:
//   node scripts/shots.mjs http://localhost:4173          all of them
//   node scripts/shots.mjs http://localhost:4173 school   only the ones with "school" in the name
// Pictures are cached for a year, so raise the number here and in src/ui/bits.tsx when they change.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const version = (name) => (name.startsWith("school-") ? "v2" : "v1");
const base = process.argv[2] ?? "http://localhost:4173";
const out = join(dirname(fileURLToPath(import.meta.url)), "../public/shots");
const { chromium } = createRequire(import.meta.url)("playwright");

const COLORS = { Math: "#5BB8FF", Reading: "#FF9A3D", Science: "#4CC38A", "Social studies": "#C08BFF", Writing: "#FF7B6E", Lunch: "#FFCF33", Recess: "#A5D64C", Homeroom: "#C3C8D4", Dismissal: "#C3C8D4", Art: "#FF8FC0", Music: "#3FC6C9", PE: "#8C9BFF" };
const min = (s) => s.split(":").reduce((h, m) => h * 60 + +m, 0);
const plan = (id, name, text) => ({ id, name, blocks: text.split(", ").map((row, i) => {
  const [, n, a, b] = /^(.+) (\S+)-(\S+)$/.exec(row);
  return { id: id + i, name: n, start: min(a), end: min(b), color: COLORS[n], alert: n !== "Homeroom", pinned: /Lunch|Recess|Homeroom|Dismissal/.test(n) };
}) });
const schedules = [
  plan("reg", "Regular day", "Homeroom 8:00-8:10, Math 8:10-9:20, Reading 9:20-10:30, Science 10:30-11:40, Lunch 11:40-12:10, Recess 12:10-12:25, Social studies 12:25-13:35, Writing 13:35-14:45, Dismissal 14:45-15:00"),
  plan("a", "A day", "Homeroom 8:00-8:10, Math 8:10-9:45, Art 9:45-10:30, Reading 10:30-11:40, Lunch 11:40-12:10, Recess 12:10-12:25, Science 12:25-14:00, Writing 14:00-14:45, Dismissal 14:45-15:00"),
  plan("b", "B day", "Homeroom 8:00-8:10, Reading 8:10-9:45, Music 9:45-10:30, Math 10:30-11:40, Lunch 11:40-12:10, Recess 12:10-12:25, Social studies 12:25-14:00, PE 14:00-14:45, Dismissal 14:45-15:00"),
];
const data = (on) => ({
  v: 1, schedules, changes: {}, swaps: {}, week: Array.from({ length: 7 }, (_, i) => ({ plan: i % 6 ? "reg" : null, alerts: true })),
  rotation: { on, days: 2, start: "2026-08-17", end: "2027-06-11", dayOff: "shift", plans: { A: "a", B: "b" } },
  daysOff: { "2027-01-01": "New Year's Day", "2027-01-18": "MLK Day", "2027-01-29": "Teacher workday" },
  settings: { sound: "ding", volume: 0.8, insist: false, warn: 0, startBell: false, clock24: false, theme: "auto", view: "day" },
});

const browser = await chromium.launch();
const only = process.argv[3]; // part of a name, to take just those
async function shot(name, hash, { size = [1280, 800], at = "10:07:20", rotation = false, before, part, go, width = size[0] < 500 ? 780 : 1600 } = {}) {
  if (only && !name.includes(only)) return;
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, timezoneId: "America/New_York", locale: "en-US", serviceWorkers: "block", hasTouch: size[0] < 500 });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(`2027-01-12T${at}-05:00`) });
  await page.goto(`${base}/app/`);
  await page.evaluate((d) => localStorage.setItem("ischeduledu:data", JSON.stringify(d)), data(rotation));
  await page.reload();
  // Bells may already ring: the button that asks to allow them only shows the first time.
  await page.mouse.click(5, 5);
  if (go) await go(page);
  else if (hash.startsWith("/import")) {
    await page.goto(`${base}/app/#/schedules/reg`);
    await page.getByRole("button", { name: "Share" }).click();
    await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
    await page.getByRole("button", { name: "Copy link" }).click();
    await page.goto(await page.evaluate(() => window.copied));
    await page.locator(".plan").waitFor();
  } else await page.goto(`${base}/app/#${hash}`);
  await page.evaluate(() => document.fonts.ready);
  await before?.(page);
  await page.evaluate((part) => {
    document.activeElement?.blur();
    // Square corners, so the dark page behind a dialog doesn't show. The site rounds them.
    if (part) document.querySelector(part).style.borderRadius = "0";
  }, part);
  await page.mouse.move(0, 0); // so nothing is lit up under the pointer
  await page.waitForTimeout(500);
  const png = await (part ? page.locator(part) : page).screenshot();
  // Shrink and compress on a blank page, because the app's own security rules block it there.
  const blank = await browser.newPage();
  // Computer pictures also come at half size, for phones.
  for (const [w, end] of width === 1600 ? [[1600, ""], [800, "-small"]] : [[width, ""]]) {
    const { url, h } = await blank.evaluate(async ([b64, w]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: w, height: Math.round((img.height * w) / img.width) });
      const c = canvas.getContext("2d");
      c.imageSmoothingQuality = "high";
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { url: canvas.toDataURL("image/webp", 0.88), h: canvas.height };
    }, [png.toString("base64"), w]);
    const file = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(join(out, `${name}${end}-${version(name)}.webp`), file);
    console.log(`${name}${end}: [${w}, ${h}] ${Math.round(file.length / 1024)} KB`);
  }
  await blank.close();
  await context.close();
}

const phone = [390, 844];
const change = (preset) => async (p) => { await p.getByRole("button", { name: "Change today" }).click(); await preset(p); };
await Promise.all([
  shot("today-desktop", "/today"),
  shot("today-phone", "/today", { size: phone }),
  shot("board-desktop", "/board", { size: [1280, 720] }),
  shot("calendar-desktop", "/calendar", { rotation: true }),
  shot("week-desktop", "/today", { rotation: true, at: "09:05:00", before: (p) => p.getByText("Week", { exact: true }).click() }),
  shot("build-desktop", "/build", { size: [1280, 960] }),
  shot("editor-desktop", "/schedules/reg/edit"),
  shot("share-phone", "/schedules/reg", { size: phone, before: (p) => p.getByRole("button", { name: "Share" }).click() }),
  shot("shared-phone", "/import", { size: phone }),
  shot("change-dialog", "/today", { at: "06:12:00", part: ".sheet", before: change((p) => p.getByText("2 hours late").click()) }),
  shot("change-dialog-assembly", "/today", { at: "07:40:00", part: ".sheet", before: change(async (p) => {
    await p.getByText("Add an assembly or event").click();
    await p.getByLabel("Event starts").fill("09:00");
    await p.getByLabel("Event starts").blur();
  }) }),
]);

// The master schedule maker, with its sample school
const school = async (page, hash = "/schedule") => {
  await page.goto(`${base}/school/`);
  await page.getByRole("button", { name: /sample school/ }).click();
  await page.locator(".school-board").first().waitFor();
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.locator("h1").first().waitFor();
  // The note about it being a sample isn't part of the picture.
  await page.addStyleTag({ content: ".banner { display: none !important; }" });
};
const MESSY = [
  ["Maple K-8 Master", "1st 8:00-8:50", "2nd 8:53-9:43", "3rd 9:46-10:36", "4th 10:39-11:29", "Lunch 11:32-12:02", "5th 12:05-12:55"],
  ["Adams", "5A Reading", "5B Reading", "Planning", "6A Reading", "Lunch", "6B Reading"],
  ["Brooks", "5B Math", "6A Math", "5A Math", "Planning", "Lunch", "5B Math"],
  ["Carter", "6A Science", "Planning", "5A Science", "5B Science", "Lunch", "6B Science"],
  ["Dunn", "6B PE", "5A PE", "6A PE", "6B PE", "Lunch", "Planning"],
].map((r) => r.join("\t")).join("\n");
await Promise.all([
  shot("school-board-desktop", "", { size: [1280, 960], go: (p) => school(p) }),
  shot("school-move-desktop", "", { size: [1280, 960], go: (p) => school(p), before: (p) => p.getByRole("button", { name: /^Ortiz, 6A Math/ }).first().click() }),
  shot("school-guide-desktop", "", { go: async (p) => { await school(p, "/guide"); await p.getByRole("button", { name: /Step 4/ }).click(); } }),
  shot("school-now-desktop", "", { at: "10:12:00", go: (p) => school(p, "/now") }),
  shot("school-sheet-desktop", "", { size: [1280, 960], go: async (p) => {
    await p.goto(`${base}/school/#/sheet`);
    await p.locator("textarea").fill(MESSY);
    await p.locator(".facts").waitFor();
    await p.locator(".facts").scrollIntoViewIfNeeded();
  } }),
  shot("school-staff-phone", "", { size: phone, go: async (p) => {
    await school(p, "/hand");
    await p.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
    await p.getByRole("button", { name: "Copy link" }).first().click();
    await p.goto(await p.waitForFunction(() => window.copied).then((x) => x.jsonValue()));
    await p.locator(".staff-names").waitFor();
  } }),
]);

if (only) { await browser.close(); process.exit(); }
// The picture that shows when someone posts a link to the site: the top of the home page, without the buttons.
const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light", serviceWorkers: "block", timezoneId: "America/New_York" });
await card.clock.install({ time: new Date("2027-01-12T10:09:36-05:00") });
await card.goto(base);
await card.evaluate(() => {
  for (const el of document.querySelectorAll(".top nav, .top .btn, .menu, .hero .buttons, .hero .small, .hero figcaption, .hero ~ *, .foot")) el.style.display = "none";
  document.querySelector(".hero").style.cssText = "min-height: 560px; padding: 16px 0 0";
  document.querySelector(".hero .wrap").style.width = "1070px";
  document.querySelector(".top .wrap").style.cssText = "width: 1070px; padding-top: 34px";
  document.querySelector(".hero h1").style.fontSize = "76px";
});
await card.evaluate(() => document.fonts.ready);
await card.waitForTimeout(400);
await card.screenshot({ path: join(out, `../share-${V}.png`) });
await browser.close();
