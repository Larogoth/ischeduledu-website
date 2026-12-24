import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as pako from "pako";
import { bellsFor, upcomingBells } from "./bells";
import { cleanData, emptyData, sampleData } from "./defaults";
import { buildDay, refit, splits, usualGap } from "./generate";
import { toCalendar } from "./ics";
import { columns, elasticScale } from "./layout";
import { picturesToPdf, toPdf } from "./pdf";
import { PAGE, drawSheet, measure, rowHeights } from "./sheet";
import { momentAt, planFor, rotationLetters } from "./resolve";
import { decodeShare, encodeShare, toIscheduleFile } from "./share";
import { addDays, formatDuration, formatTime, instant, parseTime } from "./time";
import type { Block, Data, Schedule } from "./types";

const t = (s: string) => parseTime(s)!;
const cls = (n: number) => Array.from({ length: n }, () => ({}));
const blk = (name: string, a: string, b: string, x: Partial<Block> = {}): Block => ({
  id: name, name, start: t(a), end: t(b), color: "#5BB8FF", alert: true, ...x,
});
const overlaps = (bs: Block[]) => bs.some((a, i) => bs.some((b, j) => i < j && a.start < b.end && b.start < a.end));

describe("building a day (bugs found in the iPhone generator)", () => {
  it("doesn't run the last class through a closing event", () => {
    const r = buildDay({ start: t("07:45"), end: t("14:30"), classes: cls(6), passing: 0, split: true,
      fixed: [{ name: "Lunch", start: t("11:00"), end: t("11:30") }, { name: "Dismissal", start: t("14:15"), end: t("14:30") }] });
    expect(overlaps(r.blocks)).toBe(false);
    expect(r.lengths).toEqual([60, 60, 60, 60, 60, 60]);
  });
  it("doesn't take class time for an event outside the day", () => {
    const r = buildDay({ start: t("07:45"), end: t("14:30"), classes: cls(6), passing: 0, split: true,
      fixed: [{ name: "Duty", start: t("07:00"), end: t("07:30") }] });
    expect(r.lengths.reduce((a, b) => a + b)).toBe(405);
    expect(Math.max(...r.lengths) - Math.min(...r.lengths)).toBeLessThanOrEqual(1);
  });
  it("counts overlapping fixed events once and says so", () => {
    const r = buildDay({ start: t("08:00"), end: t("12:00"), classes: cls(4), passing: 0, split: true,
      fixed: [{ name: "Lunch", start: t("10:00"), end: t("10:30") }, { name: "Assembly", start: t("10:15"), end: t("11:00") }] });
    expect(r.lengths).toEqual([45, 45, 45, 45]);
    expect(r.notes.join()).toContain("Assembly overlaps Lunch");
  });
  it("explains impossible input instead of returning nothing", () => {
    expect(buildDay({ start: 600, end: 500, classes: cls(2), fixed: [], passing: 0, split: true }).errors[0]).toContain("end after");
    expect(buildDay({ start: 480, end: 720, classes: cls(2), fixed: [{ name: "Lunch", start: 600, end: 600 }], passing: 0, split: true })
      .errors[0]).toContain("Lunch needs an end time");
    expect(buildDay({ start: 480, end: 485, classes: cls(9), fixed: [], passing: 0, split: true }).errors[0]).toContain("isn't room");
  });
  it("holds its promises across thousands of random days", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 4000; i++) {
      const start = 420 + rnd(120), end = start + 120 + rnd(360), n = 1 + rnd(10), passing = rnd(7), split = rnd(2) === 0;
      const fixed = Array.from({ length: rnd(4) }, (_, k) => {
        const s = start - 30 + rnd(end - start);
        return { name: `F${k}`, start: s, end: s + 5 + rnd(50) };
      });
      const r = buildDay({ start, end, classes: cls(n), fixed, passing, split });
      if (r.errors.length) continue;
      const made = r.blocks.filter((b) => !b.pinned);
      expect(overlaps(made)).toBe(false);
      for (const b of made) {
        expect(Number.isInteger(b.start) && Number.isInteger(b.end) && b.end > b.start && b.start >= start && b.end <= end).toBe(true);
        for (const f of fixed) expect(b.start < f.end && f.start < b.end).toBe(false);
      }
      expect(r.lengths.every((l) => l > 0)).toBe(true);
      if (split && !passing) expect(Math.max(...r.lengths) - Math.min(...r.lengths)).toBeLessThanOrEqual(1);
      if (!split) expect(made.length).toBe(n);
    }
  });
  it("says which class is split, and around what", () => {
    const day = { start: t("07:45"), end: t("14:30"), classes: cls(6), passing: 0, fixed: [{ name: "Lunch", start: t("11:30"), end: t("12:00") }] };
    expect(splits(buildDay({ ...day, split: true }).blocks)).toEqual(["Period 4 is split around Lunch: 36 min before, 26 min after."]);
    expect(splits(buildDay({ ...day, split: false }).blocks)).toEqual([]);
    const two = buildDay({ ...day, classes: cls(1), split: true, fixed: [...day.fixed, { name: "Recess", start: t("13:00"), end: t("13:15") }] });
    expect(splits(two.blocks)).toEqual(["Period 1 is split around Lunch and Recess: 225 min, then 60 min, then 75 min."]);
  });
  it("adds passing time between classes", () => {
    const r = buildDay({ start: 480, end: 480 + 4 * 50 + 3 * 5, classes: cls(4), fixed: [], passing: 5, split: true });
    expect(r.lengths).toEqual([50, 50, 50, 50]);
    expect(usualGap(r.blocks)).toBe(5);
  });
});

describe("changing today", () => {
  const day = [blk("Reading", "08:00", "09:00"), blk("Math", "09:00", "10:00"), blk("Lunch", "11:00", "11:30"), blk("Art", "11:30", "12:30")];
  it("fits a two-hour delay around lunch, keeping names, colours and order", () => {
    const r = refit(day, { start: t("10:00"), end: t("12:30"), pinned: new Set(["Lunch"]), skip: new Set(), add: [], split: false, passing: 0 });
    expect(r.blocks.filter((b) => !b.pinned).map((b) => b.name)).toEqual(["Reading", "Math", "Art"]);
    expect(overlaps(r.blocks)).toBe(false);
    expect(r.blocks.find((b) => b.name === "Lunch")).toMatchObject({ start: t("11:00"), end: t("11:30") });
  });
  it("doesn't leave half an hour empty before a morning recess", () => {
    const d = [blk("Math", "08:00", "09:00"), blk("Reading", "09:00", "10:00"), blk("Recess", "10:30", "10:45"), blk("Science", "10:45", "11:55"),
      blk("Lunch", "11:55", "12:25"), blk("Art", "12:25", "13:35"), blk("Writing", "13:35", "14:45")];
    const late = (split: boolean, end = "14:45") => refit(d, { start: t("10:00"), end: t(end), pinned: new Set(["Recess", "Lunch"]), skip: new Set(), add: [], split, passing: 0 });
    expect(late(false).blocks[0]).toMatchObject({ name: "Math", start: t("10:00"), end: t("10:30") });
    expect(late(false).notes).toEqual([]);
    expect(late(false, "12:55").notes).toEqual([]);
  });
  it("says so when a gap can't be used by a whole class", () => {
    const r = buildDay({ start: t("08:00"), end: t("12:00"), classes: cls(1), passing: 0, split: false,
      fixed: [{ name: "Assembly", start: t("08:30"), end: t("09:00") }] });
    expect(r.lengths).toEqual([180]);
    expect(r.notes).toEqual(["8:00 – 8:30 AM is empty. Splitting a class would use it."]);
  });
  it("keeps proportions, so a short homeroom stays short", () => {
    const d = [blk("Homeroom", "08:00", "08:10"), blk("Math", "08:10", "09:10"), blk("Art", "09:10", "10:10")];
    const r = refit(d, { start: t("09:00"), end: t("10:10"), pinned: new Set(), skip: new Set(), add: [], split: false, passing: 0 });
    expect(r.lengths[0]).toBeLessThanOrEqual(8);
    expect(r.lengths[1]).toBe(r.lengths[2]);
  });
  it("can drop a class and add an assembly", () => {
    const r = refit(day, { start: t("08:00"), end: t("12:30"), pinned: new Set(["Lunch"]), skip: new Set(["Math"]), split: true, passing: 0,
      add: [{ name: "Assembly", start: t("08:00"), end: t("09:00") }] });
    expect(r.blocks.some((b) => b.name === "Math")).toBe(false);
    expect(r.lengths).toEqual([90, 90]);
  });
});

describe("which plan a date gets", () => {
  const base = (): Data => ({
    ...emptyData("2026-09-14"),
    schedules: [{ id: "w", name: "Weekly", blocks: [blk("W", "08:00", "09:00")] }, { id: "a", name: "A plan", blocks: [blk("A", "08:00", "09:00")] }],
    week: Array.from({ length: 7 }, (_, i) => ({ plan: i % 6 ? "w" : null, alerts: true })),
    rotation: { on: true, days: 2, start: "2026-09-14", end: "2026-09-25", dayOff: "shift", plans: { A: "a", B: null } },
  });
  it("uses the rotation on the timeline, falling back to the weekday", () => {
    const d = base();
    expect(planFor(d, "2026-09-14")).toMatchObject({ source: "rotation", letter: "A", title: "A plan" });
    expect(planFor(d, "2026-09-15")).toMatchObject({ source: "week", letter: "B", title: "Weekly" });
    expect(planFor(d, "2026-09-13").source).toBe("none");
    expect(planFor(d, "2026-10-01")).toMatchObject({ source: "week", letter: null });
  });
  it("shifts or holds letters after a day off", () => {
    const d = base();
    d.daysOff = { "2026-09-15": "Holiday" };
    expect(rotationLetters(d.rotation, d.daysOff).get("2026-09-16")).toBe("B");
    d.rotation.dayOff = "hold";
    expect(rotationLetters(d.rotation, d.daysOff).get("2026-09-16")).toBe("A");
    expect(planFor(d, "2026-09-15")).toMatchObject({ off: true, title: "Holiday" });
  });
  it("lets a one-day change win over everything", () => {
    const d = base();
    d.changes = { "2026-09-14": { note: "", from: "A plan", blocks: [blk("X", "10:00", "11:00")] } };
    expect(planFor(d, "2026-09-14").source).toBe("change");
  });
  it("knows the moment, including passing time", () => {
    const b = [blk("1", "08:00", "09:00"), blk("2", "09:05", "10:00")];
    expect(momentAt(b, 470).phase).toBe("before");
    expect(momentAt(b, 540)).toMatchObject({ phase: "between", next: { name: "2" } });
    expect(momentAt(b, 545).now[0].name).toBe("2");
    expect(momentAt(b, 600).phase).toBe("after");
  });
});

describe("timeline", () => {
  it("keeps the axis exact while making short blocks readable", () => {
    const b = [blk("HR", "08:00", "08:05"), blk("1", "08:05", "09:00")];
    const s = elasticScale(b, 450, 570, 1.5, 34);
    expect(s.y(485) - s.y(480)).toBeCloseTo(34);
    expect(s.y(482.5)).toBeCloseTo((s.y(480) + s.y(485)) / 2);
    expect(s.y(540) - s.y(485)).toBeCloseTo(82.5);
    expect(s.y(450)).toBe(0);
    expect(s.y(570)).toBeCloseTo(s.height);
  });
  it("uses only as many columns as needed at once", () => {
    const p = columns([blk("a", "08:00", "09:00"), blk("b", "08:30", "10:00"), blk("c", "09:00", "10:00"), blk("d", "10:00", "11:00")]);
    expect(p.map((x) => [x.block.name, x.col, x.cols])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 0, 2], ["d", 0, 1]]);
  });
});

describe("sharing", () => {
  const s: Schedule = { id: "1", name: "Café day ✏️", blocks: [blk("Reading", "08:00", "09:00", { color: "#FF7B6E" }), blk("Lunch", "11:00", "11:30", { alert: false })] };
  const strip = (x: Schedule) => ({ name: x.name, blocks: x.blocks.map(({ id, ...b }) => b) });
  it("round-trips names, times, colours and alerts", () => {
    expect(strip(decodeShare("https://ischeduledu.app/app/#/import?" + encodeShare(s)))).toEqual(strip(s));
    expect(strip(decodeShare("ischeduled://import?" + encodeShare(s)))).toEqual(strip(s));
    expect(strip(decodeShare(toIscheduleFile(s)))).toEqual(strip(s));
  });
  it("always fits the iPhone app's 4x unzip buffer", () => {
    for (const n of [1, 5, 20, 40, 80]) {
      const big = { ...s, blocks: Array.from({ length: n }, (_, i) => blk(`Rotation ${i}`, "08:00", "09:00")) };
      const q = new URLSearchParams(encodeShare(big));
      const zip = atob(q.get("data")!.replace(/-/g, "+").replace(/_/g, "/"));
      if (q.get("c") === "1") {
        const raw = pako.inflateRaw(Uint8Array.from(zip, (c) => c.charCodeAt(0)));
        expect(raw.length).toBeLessThan(zip.length * 4);
      }
      expect(decodeShare("x?" + encodeShare(big)).blocks.length).toBe(n);
    }
  });
  it("reads what the iPhone app makes", () => {
    const secs = (h: number, m: number) => (new Date(2025, 0, 15, h, m).getTime() - Date.UTC(2001, 0, 1)) / 1000;
    const v3 = { n: "Mine", t: 1, e: [{ n: "1st", s: secs(7, 55), e: secs(8, 49) }] };
    const b64 = btoa(String.fromCharCode(...pako.deflateRaw(new TextEncoder().encode(JSON.stringify(v3))))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    expect(decodeShare(`https://ischeduledu.app/import?data=${b64}&v=3&c=1`).blocks[0]).toMatchObject({ name: "1st", start: 475, end: 529 });
    expect(decodeShare(`https://ischeduledu.app/import?data=${b64}?v=3?c=1`).blocks[0].start).toBe(475);
    const old = { id: "x", name: "Old", setEvents: [{ name: "2nd", start: secs(9, 0), end: secs(10, 0) }] };
    expect(decodeShare("ischeduled://import?data=" + encodeURIComponent(btoa(JSON.stringify(old)))).blocks[0].end).toBe(600);
    expect(decodeShare(JSON.stringify(old)).name).toBe("Old");
  });
  it("rejects junk with a sentence a person can act on", () => {
    expect(() => decodeShare("https://example.com")).toThrow("isn't an iSchedulEDU");
    expect(() => decodeShare("https://x/import?data=abc&v=3&c=1")).toThrow("cut off or damaged");
    expect(() => decodeShare('{"n":"x","e":[]}')).toThrow("no classes");
  });
});

describe("bells", () => {
  const d = sampleData("2026-09-14");
  it("rings at the end of classes, with warnings when asked", () => {
    const p = planFor({ ...d, rotation: { ...d.rotation, on: false } }, "2026-09-14");
    const b = bellsFor(p, { ...d.settings, warn: 2 });
    expect(b[0]).toMatchObject({ kind: "warn", at: 473, title: "2 min left in Homeroom" });
    expect(b[1]).toMatchObject({ kind: "end", title: "Homeroom has ended", body: "Next: Reading at 7:58 AM" });
    expect(b[b.length - 1].body).toBe("That's the end of the day.");
  });
  it("covers every weekday that shares a schedule, and none on days off or muted days", () => {
    const x = { ...d, rotation: { ...d.rotation, on: false }, daysOff: { "2026-09-16": "" }, week: d.week.map((w, i) => ({ ...w, alerts: i !== 4 })) };
    const days = new Set(upcomingBells(x, "2026-09-14", 7, 0).map((b) => b.iso));
    expect([...days]).toEqual(["2026-09-14", "2026-09-15", "2026-09-18"]);
  });
  it("puts them in a calendar file with unique ids", () => {
    const { text, count } = toCalendar(d, { from: "2026-09-14", to: "2026-09-18", classes: true, bells: true });
    const ids = text.match(/^UID:.*$/gm)!;
    expect(new Set(ids).size).toBe(count);
    expect(text).toContain("DTSTART:20260914T074500");
    expect(text.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});

describe("safety", () => {
  it("keeps wall-clock times across daylight saving", () => {
    expect(instant("2026-03-08", 485).getHours()).toBe(8);
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
  });
  it("survives damaged saved data and drops links to deleted schedules", () => {
    for (const junk of [null, 5, "x", [], { schedules: "no", week: 3, daysOff: [1] }]) expect(cleanData(junk).week).toHaveLength(7);
    const c = cleanData({ schedules: [{ id: "a", blocks: [{ start: 5, end: 2 }] }], week: [{ plan: "gone" }], rotation: { plans: { A: "gone" } }, swaps: { "2026-01-01": "gone" } });
    expect(c.week[0].plan).toBeNull();
    expect(c.rotation.plans.A).toBeNull();
    expect(c.swaps).toEqual({});
    expect(c.schedules[0].blocks).toEqual([]);
  });
  it("moves the sample day to the current time in the evening and on weekends", () => {
    for (const day of ["2026-09-15", "2026-09-19"]) for (let m = 0; m < 1440; m += 7) {
      const { phase, next } = momentAt(planFor(sampleData(day, m), day).blocks, m);
      expect(phase === "class" || (next && next.start - m <= 465)).toBeTruthy();
    }
    expect(momentAt(planFor(sampleData("2026-09-19", 1080), "2026-09-19").blocks, 1080).phase).toBe("class");
  });
  it("opens a link pasted with the message around it", () => {
    const day = sampleData("2026-09-14").schedules[0];
    expect(decodeShare(`Here you go: https://ischeduledu.app/import?${encodeShare(day)} See you Monday!`).blocks.length).toBe(day.blocks.length);
    expect(decodeShare(`https://ischeduledu.app/import?${encodeShare(day)}\n\nSent from my iPhone`).name).toBe(day.name);
  });
  describe("the printed page", () => {
    const file = (n: string) => new Uint8Array(readFileSync(new URL(`../fonts/overpass-${n}.ttf`, import.meta.url)));
    const fonts = { body: file("body"), bold: file("bold") };
    const day = sampleData("2026-09-14").schedules[0];
    const words = (s: Schedule, h24 = false) => {
      const pages: string[][] = [];
      drawSheet(s, h24, "https://ischeduledu.app/import?data=x", () => {
        const page: string[] = [];
        pages.push(page);
        return { shape: () => {}, inside: (_, draw) => draw(), link: () => {}, text: (x, y, size, str, bold) => {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x + measure(str, size, bold)).toBeLessThanOrEqual(PAGE.w - 20);
          expect(y).toBeLessThan(PAGE.h);
          page.push(str);
        } };
      });
      return pages;
    };
    it("is a PDF whose index points at every part", () => {
      for (const made of [toPdf(day, false, "https://ischeduledu.app/", fonts), picturesToPdf("Día 🎉", [{ jpeg: "one", links: [] }, { jpeg: "three", links: [] }], 30, 40)]) {
        const s = Array.from(made, (c) => String.fromCharCode(c)).join("");
        expect(s.startsWith("%PDF-1.4")).toBe(true);
        const table = s.slice(Number(/startxref\n(\d+)\n%%EOF$/.exec(s)![1])).match(/^\d{10} 00000 n /gm)!;
        table.forEach((line, i) => expect(s.slice(parseInt(line, 10)).startsWith(`${i + 1} 0 obj\n`)).toBe(true));
      }
    });
    it("shows every class with its start, end and length", () => {
      const [page] = words(day);
      for (const b of day.blocks) {
        expect(page).toContain(b.name);
        expect(page).toContain(`to ${formatTime(b.end)}`);
        expect(page).toContain(formatDuration(b.end - b.start));
      }
      expect(words(day, true)[0]).toContain("to 14:30");
    });
    it("fits long names and long days", () => {
      const block = (i: number, name: string) => ({ id: `${i}`, name, start: 420 + i * 20, end: 440 + i * 20, color: "#5BB8FF", alert: true });
      const long = { id: "x", name: "Wednesday early release with an assembly and picture day retakes", blocks: Array.from({ length: 34 }, (_, i) => block(i, i % 2 ? "Intervention and enrichment with reading groups" : "Supercalifragilisticexpialidocious")) };
      const pages = words(long);
      expect(pages.length).toBe(3);
      expect(pages.flat().filter((w) => w.startsWith("to ")).length).toBe(34);
      expect(words({ id: "e", name: "Empty", blocks: [] }).length).toBe(1);
      expect(rowHeights([10, 60, 60, 30], 400).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(400.1);
    });
  });
});
