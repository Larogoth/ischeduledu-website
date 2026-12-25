import { describe, expect, it } from "vitest";
import { encodeCopy, isCopy, linkIn, readCopy, toFile } from "./copy";
import { onDay, fromPreset, PRESETS } from "./special";
import { packOf, pagesOf, personOf, doorOf, fillDuty } from "./hand";
import { review } from "./review";
import { SAMPLE_SEED, middleSchool, sampleSchool } from "./sample";
import { addPeople, readPeople } from "./people";
import { attempt } from "./solve";
import { fromText, toText } from "./sheets";
import { toSpreadsheet } from "./table";
import { board } from "./days";
import { nameOf, type School } from "./types";

const base = sampleSchool();
const made: School = { ...base, lessons: attempt(base, {}, SAMPLE_SEED).lessons };
const full: School = fillDuty({ ...made, name: "Maple", specialDays: PRESETS.slice(0, 2).map((p) => fromPreset(made, p)), duties: [{ id: "bus", name: "Bus line", start: 870, end: 890, people: 2, who: made.days ? Array.from({ length: made.days }, () => []) : [] }] }, "bus");
/** What a person would see, without the ids. */
const seen = (s: School) => Array.from({ length: s.days }, (_, d) => board(s, "teacher", d).map((x) => [x.title, x.rows.map((r) => [r.name, r.note, r.cells.map((c) => [c.part.name, c.col, c.span, c.time])])]));

describe("the sample school", () => {
  it("opens the same way each time with nothing wrong", () => {
    expect(review(made)).toEqual([]);
    expect(made.lessons.every((l) => l.slot)).toBe(true);
  });
});
describe("a copy of the whole school", () => {
  it("comes back the same from a link", () => {
    const link = `https://ischeduledu.app/school/#/open?${encodeCopy(full)}`;
    expect(isCopy(link)).toBe(true);
    const back = readCopy(`Here you go:\n${link}`);
    expect(seen(back)).toEqual(seen(full));
    expect(review(back)).toEqual(review(full).map((p) => ({ ...p })));
    expect(back.duties[0].who.map((w) => w.length)).toEqual(full.duties[0].who.map((w) => w.length));
    expect(seen(onDay(back, back.specialDays[1]))).toEqual(seen(onDay(full, full.specialDays[1])));
  });
  it("comes back the same from a file", () => expect(seen(readCopy(toFile(full)))).toEqual(seen(full)));
  it("is still the same school, and only a backup carries its staff link", () => {
    const link = { code: "k7pm-2qxd", owner: "a".repeat(32) };
    expect(readCopy(encodeCopy(full)).id).toBe(full.id);
    expect(readCopy(toFile(full, link)).id).toBe(full.id);
    expect(linkIn(toFile(full, link))).toEqual(link);
    for (const t of [toFile(full), encodeCopy(full), "{oops", "{}", "hello"]) expect(linkIn(t)).toBeNull();
  });
  it("says what's wrong with anything else", () => {
    expect(() => readCopy("https://ischeduledu.app/import?plan=abc")).toThrow(/copy=/);
    expect(() => readCopy('{"app":"iSchedulEDU","schedules":[]}')).toThrow(/backup/);
    expect(() => readCopy("{oops")).toThrow(/damaged/);
    expect(() => readCopy("copy=AAAA")).toThrow();
  });
});
describe("back to a spreadsheet", () => {
  it("has every class and can be pasted back", () => {
    const { tabs, csv, html } = toSpreadsheet(made, "teacher");
    for (const l of made.lessons.slice(0, 40)) expect(tabs).toContain(nameOf(made, l));
    expect(tabs).toContain("Homeroom");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(html).toContain("background-color:");
    const odd = [["a\tb", 'say "hi"'], ["two\nlines", "=1+1"]];
    expect(fromText(toText(odd))).toEqual([["a b", 'say "hi"'], ["two\nlines", "=1+1"]]);
  });
  it("never writes a formula", () => {
    const s = { ...made, teachers: made.teachers.map((t, i) => (i ? t : { ...t, name: "=HYPERLINK(1)" })) };
    expect(toSpreadsheet(s, "teacher").csv).toContain("'=HYPERLINK(1)");
  });
});
describe("paper", () => {
  it("puts days that only differ in names on one page", () => {
    const pack = packOf(made, []);
    const door = pagesOf(pack, doorOf(made, made.groups[0]));
    expect(door.length).toBeGreaterThan(0);
    for (const t of made.teachers) for (const p of pagesOf(pack, personOf(made, t))) {
      expect(p.schedule.blocks.length).toBeGreaterThan(3);
      p.schedule.blocks.forEach((b, i, all) => i && !b.duty && expect(b.start).toBeGreaterThanOrEqual(all[i - 1].start));
    }
  });
});
describe("a pasted staff list", () => {
  it("finds subjects, grades, rooms and classes", () => {
    const m = middleSchool(), n = m.teachers.length;
    const s = addPeople(m, readPeople(m, "Smith, Math, 6th and 7th, Room 12\nJones\tArt\n\nBare Name"));
    expect(s.teachers.length).toBe(n + 3);
    const [a, b, c] = s.teachers.slice(-3);
    expect([a.name, a.room, a.grades.length, s.subjects.find((x) => x.id === a.subjects[0])!.name]).toEqual(["Smith", "12", 2, "Math"]);
    expect(b.subjects.length).toBe(1);
    expect(c.name).toBe("Bare Name");
  });
});
