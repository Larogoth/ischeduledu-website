import { describe, expect, it } from "vitest";
import { bellsFor, upcomingBells } from "./bells";
import { cleanData, emptyData } from "./defaults";
import { forStudents, hostOf, inOrder, mainOf, roleOf, studentCopy } from "./duty";
import { refit } from "./generate";
import { momentAt, planFor, studentPlan } from "./resolve";
import { decodeShare, encodeShare, toIscheduleFile } from "./share";
import { drawSheet, rowHeights } from "./sheet";
import { parseTime } from "./time";
import type { Block, Data, Schedule } from "./types";

const t = (s: string) => parseTime(s)!;
const b = (name: string, start: string, end: string, more: Partial<Block> = {}): Block => ({ id: name, name, start: t(start), end: t(end), color: "#5BB8FF", alert: true, ...more });
const day = [b("Bathroom Duty", "08:00", "08:10"), b("1st Period", "08:00", "08:50"), b("2nd Period", "08:55", "09:45"), b("Lunch", "09:50", "10:20")];
const names = (x: Block[]) => x.map((y) => y.name);
const data = (blocks: Block[]): Data => ({ ...emptyData("2026-09-15"), schedules: [{ id: "a", name: "Regular", blocks }], week: Array.from({ length: 7 }, () => ({ plan: "a", alerts: true })) });
const words = (s: Schedule) => { const out: string[] = []; drawSheet(s, false, "https://ischeduledu.app/x", () => ({ shape() {}, inside(_, d) { d(); }, text(_x, _y, _s, str) { out.push(str); }, link() {} })); return out.join("|"); };

describe("telling duties from classes", () => {
  it("sees something short inside a longer class as a duty, just for the teacher", () => {
    expect(day.map((x) => roleOf(x, day))).toEqual(["me", "class", "class", "class"]);
    expect(hostOf(day[0], day)?.name).toBe("1st Period");
    expect(names(inOrder(day))).toEqual(["1st Period", "Bathroom Duty", "2nd Period", "Lunch"]);
  });
  it("shows students what they take part in, but not the teacher's duty at it", () => {
    const d = [b("4th Period", "11:00", "12:30"), b("B Lunch", "11:30", "12:00"), b("Lunch duty", "12:00", "12:20")];
    expect(d.map((x) => roleOf(x, d))).toEqual(["class", "all", "me"]);
  });
  it("leaves full classes and small slips alone", () => {
    for (const d of [[b("Art", "08:00", "08:50"), b("Band", "08:20", "09:10")], [b("Homeroom", "07:45", "07:56"), b("Reading", "07:55", "08:50")], [b("Homeroom", "07:45", "07:55"), b("Reading", "07:55", "08:50")]])
      expect(d.map((x) => roleOf(x, d))).toEqual(["class", "class"]);
  });
  it("does what the teacher says over what it guesses", () => {
    const no = [{ ...day[0], duty: "no" as const }, ...day.slice(1)];
    expect(roleOf(no[0], no)).toBe("class");
    const alone = [...day, b("Bus line", "14:30", "14:50", { duty: "me" })];
    expect(hostOf(alone[4], alone)).toBeNull();
    expect(names(mainOf(alone))).toContain("Bus line");
  });
});

describe("the countdown with a duty", () => {
  it("keeps the class as the main event and drops the duty when it ends", () => {
    const at = momentAt(day, t("08:03"));
    expect([names(at.now), names(at.duties), at.next?.name]).toEqual([["1st Period"], ["Bathroom Duty"], "2nd Period"]);
    expect(momentAt(day, t("08:10")).duties).toEqual([]);
    expect(momentAt(day, t("07:50")).next?.name).toBe("1st Period");
  });
  it("counts down a duty that starts before class until class begins", () => {
    const d = [b("Hall duty", "07:50", "08:10"), ...day.slice(1)];
    expect(momentAt(d, t("07:40")).next?.name).toBe("Hall duty");
    expect(names(momentAt(d, t("07:55")).now)).toEqual(["Hall duty"]);
    expect(names(momentAt(d, t("08:01")).now)).toEqual(["1st Period"]);
    expect(names(momentAt(d, t("08:01")).duties)).toEqual(["Hall duty"]);
    const seen = studentPlan(planFor(data(d), "2026-09-15"));
    expect(momentAt(seen.blocks, t("07:55"))).toMatchObject({ phase: "before", next: { name: "1st Period" } });
  });
});

describe("keeping duties from students", () => {
  const s: Schedule = { id: "a", name: "Regular", blocks: [...day, b("Announcements", "08:55", "09:00")] };
  it("leaves them out of links, files, the printed page and its code", () => {
    const c = studentCopy(s);
    for (const out of [JSON.stringify(decodeShare(encodeShare(c))), toIscheduleFile(c), words(c)]) {
      expect(out).not.toContain("Bathroom");
      expect(out).toContain("Announcements");
    }
    expect(words(s)).toContain("1st Period|50 min|Bathroom Duty|8:00 AM to 8:10 AM");
  });
  it("keeps the choice when the whole schedule is sent, saved or restored", () => {
    const marked = s.blocks.map((x) => ({ ...x, duty: x.name === "Lunch" ? "no" as const : x.name === "Bathroom Duty" ? "me" as const : undefined }));
    expect(decodeShare(encodeShare({ ...s, blocks: marked })).blocks.map((x) => x.duty)).toEqual([undefined, "me", undefined, undefined, "no"]);
    expect(decodeShare(toIscheduleFile({ ...s, blocks: marked })).blocks.find((x) => x.name === "Bathroom Duty")?.duty).toBe("me");
    expect(cleanData(data(marked)).schedules[0].blocks[0].duty).toBe("me");
    expect("duty" in cleanData(data([{ ...day[0], duty: "junk" as "me" }])).schedules[0].blocks[0]).toBe(false);
  });
  it("never rings them on the classroom display, even when a class ends at the same minute", () => {
    const d = [...day, b("Hall duty", "08:40", "08:50")];
    const from = new Date(2026, 8, 15).getTime();
    const all = upcomingBells(data(d), "2026-09-15", 1, from), seen = upcomingBells(data(d), "2026-09-15", 1, from, true);
    expect(all.map((x) => x.title)).toContain("1st Period and Hall duty have ended");
    expect(JSON.stringify(seen)).not.toMatch(/duty/i);
    expect(seen.map((x) => x.title)).toEqual(["1st Period has ended", "2nd Period has ended", "Lunch has ended"]);
  });
  it("still leaves them out after the day is re-fitted", () => {
    const r = refit(day, { start: t("08:00"), end: t("08:45"), pinned: new Set(), skip: new Set(), add: [], split: false, passing: 5 });
    expect(names(forStudents(r.blocks))).toEqual(["1st Period", "2nd Period", "Lunch"]);
  });
});

it("says which class is still on when a duty's bell rings", () => {
  const plan = planFor(data(day), "2026-09-15");
  expect(bellsFor(plan, emptyData().settings)[0]).toMatchObject({ title: "Bathroom Duty has ended", body: "1st Period is still on, until 8:50 AM" });
});

describe("a duty on a late-start day", () => {
  const fit = (blocks: Block[], opt: Partial<Parameters<typeof refit>[1]> = {}) => refit(blocks, { start: t("10:00"), end: t("12:00"), pinned: new Set(), skip: new Set(), add: [], split: false, passing: 5, ...opt }).blocks;
  it("goes with its class and takes no time from the others", () => {
    const r = fit(day);
    const [host, duty] = [r.find((x) => x.name === "1st Period")!, r.find((x) => x.name === "Bathroom Duty")!];
    expect([duty.start, duty.end]).toEqual([host.start, host.start + 10]);
    expect(names(mainOf(r))).toEqual(["1st Period", "2nd Period", "Lunch"]);
    expect(host.end - host.start).toBeGreaterThan(35);
  });
  it("stays inside a shorter class, and goes when the class goes", () => {
    const late = [b("Pull-out", "08:40", "08:50"), ...day.slice(1)];
    const r = fit(late, { end: t("10:45") });
    const [host, duty] = [r.find((x) => x.name === "1st Period")!, r.find((x) => x.name === "Pull-out")!];
    expect(duty.start).toBeGreaterThanOrEqual(host.start);
    expect(duty.end).toBe(host.end);
    expect(names(fit(day, { skip: new Set(["1st Period"]) }))).not.toContain("Bathroom Duty");
  });
  it("keeps the time of a duty with no class around it", () => {
    const bus = b("Bus line", "11:50", "12:00", { duty: "me" });
    const r = fit([...day, bus]);
    expect(r.find((x) => x.name === "Bus line")).toMatchObject({ start: bus.start, end: bus.end, duty: "me" });
  });
});

it("gives rows with duties room without running off the page", () => {
  const h = rowHeights(Array(14).fill(45), 498, [15, 15, ...Array(12).fill(0)]);
  expect(h.reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(498.5);
  expect(h[0]).toBeGreaterThanOrEqual(h[5]);
});
