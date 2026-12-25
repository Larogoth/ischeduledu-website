import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { toTable } from "./days";
import { cellsOf, codesIn, readGrid, timesIn, toSchool } from "./read";
import { review } from "./review";
import { middleSchool, sampleSchool } from "./sample";
import { fromExcel, fromText } from "./sheets";
import { buildNow } from "./solve";
import { look, type School } from "./types";

const read = (text: string) => { const r = readGrid(fromText(text))!; return { r, s: toSchool([r], cellsOf([r]), "same") }; };
/** "5A Math Alvarez 1st" for every lesson, to compare two schools whatever their ids are. */
const facts = (s: School) => s.lessons.flatMap((l) => { const k = look(s); return l.teachers.map((t) => [l.groups.map((g) => k.group.get(g)!.name).join("+"), k.subject.get(l.subject)?.name, k.teacher.get(t)!.name, k.slot.get(l.slot!)!.name, l.len].join(" ")); }).sort();

describe("small things", () => {
  it("reads times the way schools write them", () => {
    expect(timesIn("8:00-8:50")).toEqual([480, 530]);
    expect(timesIn("12:55 to 1:45")).toEqual([775, 825]);
    expect(timesIn("7:55AM – 8:40 a.m.")).toEqual([475, 520]);
    expect(timesIn("1:05 PM")).toEqual([785]);
    expect(timesIn("Room 204")).toEqual([]);
  });
  it("finds classes in a cell", () => {
    expect(codesIn("5A Math").codes).toEqual(["5A"]);
    expect(codesIn("Math 6-B").codes).toEqual(["6B"]);
    expect(codesIn("7th C Science").codes).toEqual(["7C"]);
    expect(codesIn("KB").codes).toEqual(["KB"]);
    expect(codesIn("5A/5B PE").codes).toEqual(["5A", "5B"]);
    expect(codesIn("5A/B PE").codes).toEqual(["5A", "5B"]);
    expect(codesIn("6 Art").codes).toEqual([]);
    expect(codesIn("Math Rm 5A").codes).toEqual([]);
    expect(codesIn("A Day").codes).toEqual([]);
  });
});

describe("teachers down the side", () => {
  it("reads names, times and cells", () => {
    const { r, s } = read([
      "Lincoln Middle School 2026-27", "Teacher\tRoom\t1st\t2nd\t3rd\t4th\t5th", "\t\t8:00-8:50\t8:53-9:43\t9:46-10:36\t10:39-11:29\t11:32-12:22",
      "Smith\t101\t6A Math\t6B Math\tPlanning\tLunch\t6C Math", "Jones, Ann\t102\t6B Reading\t6A Reading\t6C Reading\tLunch\tPLAN", "Coach Lee\tGym\t6C PE\tPrep\t6A/6B PE\tLunch\t",
    ].join("\n"));
    expect(r).toMatchObject({ by: "teacher", sideways: false, title: "Lincoln Middle School 2026-27" });
    expect(r.columns.map((c) => [c.name, c.start, c.end])).toEqual([["1st", 480, 530], ["2nd", 533, 583], ["3rd", 586, 636], ["4th", 639, 689], ["5th", 692, 742]]);
    expect(s.teachers.map((t) => [t.name, t.room])).toEqual([["Smith", "101"], ["Jones, Ann", "102"], ["Coach Lee", "Gym"]]);
    expect(s.grades.map((g) => [g.name, look(s).slot.get(g.lunch!)?.name])).toEqual([["6th Grade", "4th"]]);
    expect(facts(s)).toContain("6A+6B PE Coach Lee 3rd 1");
    expect(review(s).filter((p) => p.serious)).toEqual([]);
  });
  it("sees a class in two places and a teacher with no planning", () => {
    const { s } = read("\tPeriod 1\tPeriod 2\tPeriod 3\nSmith\t5A Math\t5B Math\tLunch\nJones\t5A Science\tPlan\tLunch");
    expect(review(s).map((p) => p.kind)).toEqual(["class-twice", "no-planning", "nowhere", "nowhere"]);
  });
  it("reads grade headings, double periods and stacked cells", () => {
    const { s } = read('\t1\t2\t3\t4\n5th Grade\t\t\t\t\nSmith\t"5A\nReading"\t"5A\nReading"\tLunch\tPlanning\n6th Grade\nJones\t"6A\nMath"\tPlanning\tLunch\t"6B\nMath"');
    expect(facts(s)).toEqual(["5A Reading Smith Period 1 2", "6A Math Jones Period 1 1", "6B Math Jones Period 4 1"]);
  });
  it("gives a class to a teacher who keeps one all day, and finds it by name elsewhere", () => {
    const { s } = read("Teacher\tGrade\t8:00-8:45\t8:45-9:30\t9:30-10:15\t10:15-11:00\t11:00-11:30\t11:30-12:15\nMrs. Adams\t1st\tReading\tReading\tMath\tSpecials\tLunch\tScience\nMs. Bell\t1st\tReading\tReading\tSpecials\tMath\tLunch\tScience\nMr. Cole (PE)\t\t\tPlanning\tBell\tAdams\tLunch\t");
    expect(s.groups.map((g) => g.name)).toEqual(["Adams's class", "Bell's class"]);
    expect(s.grades.map((g) => g.name)).toEqual(["1st Grade"]);
    expect(s.teachers.map((t) => !!t.own)).toEqual([true, true, false]);
    expect(facts(s).filter((f) => f.includes("Mr. Cole"))).toEqual(["Adams's class PE Mr. Cole Period 4 1", "Bell's class PE Mr. Cole Period 3 1"]);
  });
});

describe("other shapes", () => {
  it("reads periods down the side", () => {
    const { r, s } = read("Period\tTime\tSmith\tJones\n1\t8:00-8:50\t6A Math\t6B Science\n2\t8:55-9:45\t6B Math\t6A Science\n3\t9:50-10:40\tPlanning\tPlanning\n4\t10:45-11:15\tLunch\tLunch");
    expect(r).toMatchObject({ sideways: true, by: "teacher" });
    expect(r.columns.map((c) => c.start)).toEqual([480, 535, 590, 645]);
    expect(facts(s)).toEqual(["6A Math Smith Period 1 1", "6A Science Jones Period 2 1", "6B Math Smith Period 2 1", "6B Science Jones Period 1 1"]);
  });
  it("reads classes down the side", () => {
    const { r, s } = read("Homeroom\t1st period\t2nd period\tLunch\t3rd period\n5A\tMath - Smith\tReading - Jones\tLunch\tPE - Lee\n5B\tReading - Jones\tMath - Smith\tLunch\tArt - Moss");
    expect(r.by).toBe("class");
    expect(r.columns.map((c) => c.kind)).toEqual(["class", "class", "lunch", "class"]);
    expect(facts(s)).toEqual(["5A Math Smith 1st period 1", "5A PE Lee 3rd period 1", "5A Reading Jones 2nd period 1", "5B Art Moss 3rd period 1", "5B Math Smith 2nd period 1", "5B Reading Jones 1st period 1"]);
    expect(review(s).filter((p) => p.serious)).toEqual([]);
  });
  it("puts what it isn't sure of first", () => {
    const r = readGrid(fromText("\t1st\t2nd\t3rd\nSmith\t6A Math\tPod time\tLunch\nJones\tPod time\t6A ELA\tLunch"))!;
    expect(cellsOf([r])[0]).toMatchObject({ text: "Pod time", times: 2, meaning: { sure: false } });
  });
  it("joins A and B days", () => {
    const a = readGrid(fromText("\t1st\t2nd\t3rd\nSmith\t6A Math\tPlan\tLunch\nLee\t6B PE\tPlan\tLunch"))!, b = readGrid(fromText("\t1st\t2nd\t3rd\nSmith\t6A Math\tPlan\tLunch\nLee\t6B Art\tPlan\tLunch"))!;
    const s = toSchool([a, b], cellsOf([a, b]), "letters");
    expect(s.days).toBe(2);
    expect(s.lessons.map((l) => l.days).sort()).toEqual([1, 2, 3]);
  });
  it("says so when there's no schedule in it", () => {
    expect(readGrid(fromText("Name\tPhone\nSmith\t555-1234"))).toBe(null);
    expect(readGrid(fromText("hello"))).toBe(null);
  });
});

describe("there and back", () => {
  for (const [what, make] of [["middle school", middleSchool], ["K-8", sampleSchool]] as const) it(`reads a ${what} back from its own spreadsheet`, () => {
    const s0 = make();
    if (s0.bells.length > 1) { // one set of times per sheet
      s0.grades = s0.grades.filter((g) => g.bell === "low"); s0.bells = [s0.bells[0]]; s0.groups = s0.groups.filter((g) => s0.grades.some((x) => x.id === g.grade));
      s0.teachers = s0.teachers.filter((t) => t.own || !t.grades.length);
    }
    s0.cycle = "same"; s0.days = 1;
    for (const g of s0.grades) g.needs = g.needs.filter((n) => n.subject !== "ss").map((n) => ({ ...n, days: 1 }));
    const s = { ...s0, lessons: buildNow(s0).lessons };
    const quote = (c: string) => (/["\n\t]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
    for (const by of ["teacher", "class"] as const) {
      const [t] = toTable(s, by, 0);
      const { s: back } = read([t.head, ...t.rows.map((r) => r.cells)].map((r) => r.map(quote).join("\t")).join("\n"));
      expect(facts(back)).toEqual(facts(s));
      expect(back.bells[0].slots.map((x) => [x.name, x.start, x.end, x.kind])).toEqual(s.bells[0].slots.map((x) => [x.name, x.start, x.end, x.kind]));
      expect(review(back).filter((p) => p.serious).map((p) => p.text)).toEqual([]);
      expect(back.grades.map((g) => look(back).slot.get(g.lunch!)?.name)).toEqual(s.grades.map((g) => look(s).slot.get(g.lunch!)?.name));
      // and it knows enough to make a new one from it
      const again = { ...back, lessons: buildNow(back).lessons };
      expect(review(again).filter((p) => p.serious).map((p) => p.text)).toEqual([]);
    }
  });
});

describe("Excel files", () => {
  it("reads cells, merged cells, times and every sheet", () => {
    const file = join(mkdtempSync(join(tmpdir(), "sheet-")), "a.xlsx");
    execFileSync("python3", ["-I", "-c", `
import sys, datetime
from openpyxl import Workbook
w = Workbook(); a = w.active; a.title = "Master & more"
a["A1"] = "Lincoln <K-8>"; a.merge_cells("A1:E1")
for i, v in enumerate(["Teacher", "1st", "2nd", "3rd", "4th"]): a.cell(3, i + 1, v)
a["B4"] = datetime.time(8, 0); a["C4"] = datetime.time(8, 50); a["D4"] = datetime.time(9, 40); a["E4"] = datetime.time(13, 5)
a["A5"] = "Smith"; a["B5"] = "5A Reading"; a.merge_cells("B5:C5"); a["D5"] = "Planning"; a["E5"] = "Lunch"
a["A6"] = "Jones"; a["B6"] = "5B Math"; a["C6"] = "Planning"; a["D6"] = "5A Math"; a["E6"] = "Lunch"
b = w.create_sheet("B day"); b["A1"] = 5; b["B1"] = 1.5
c = w.create_sheet("Old"); c["A1"] = "x"; c.sheet_state = "hidden"
w.create_sheet("Empty"); w.save(sys.argv[1])
`, file]);
    const pages = fromExcel(new Uint8Array(readFileSync(file)));
    expect(pages.map((p) => p.name)).toEqual(["Master & more", "B day"]);
    expect(pages[1].grid).toEqual([["5", "1.5"]]);
    const r = readGrid(pages[0].grid)!;
    expect(r.title).toBe("Lincoln <K-8>");
    expect(r.columns.map((c) => c.start)).toEqual([480, 530, 580, 785]);
    expect(facts(toSchool([r], cellsOf([r]), "same"))).toEqual(["5A Math Jones 3rd 1", "5A Reading Smith 1st 2", "5B Math Jones 1st 1"]);
  });
  it("explains a file it can't use", () => {
    expect(() => fromExcel(new Uint8Array([0xd0, 0xcf, 1, 2]))).toThrow(/older kind/);
    expect(() => fromExcel(new TextEncoder().encode("hello there, not a zip at all"))).toThrow(/doesn't look like/);
  });
});
