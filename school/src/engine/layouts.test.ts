import { describe, expect, it } from "vitest";
import { cellsOf, readGrid, splitDays, toSchool, used, type Reading } from "./read";
import { review } from "./review";
import { fromText } from "./sheets";
import { has, look, nameOf, type School } from "./types";

// Layouts schools really use. Each one has to come out right, or be turned down, and never be read wrong.

const cells = (text: string) => fromText(text.trim().split("\n").map((r) => r.split("|").map((c) => c.trim()).join("\t")).join("\n"));
function bring(text: string): { s: School; part: number } {
  const grid = cells(text), days = splitDays(grid);
  const all = (days?.grids ?? [grid]).map((g) => readGrid(g)!) as Reading[];
  return { s: toSchool(all, cellsOf(all), days?.cycle ?? "same"), part: Math.min(...all.map((r, i) => used((days?.grids ?? [grid])[i], r))) };
}
const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
function tell(s: School): string[] {
  const k = look(s);
  const line = (who: string, list: typeof s.lessons) => `${who}: ${list.map((l) => [nameOf(s, l), k.slot.get(l.slot ?? "")?.name ?? "nowhere", l.len > 1 ? `x${l.len}` : "", [...Array(s.days).keys()].every((d) => has(l.days, d)) ? "" : [..."MTWRF"].filter((_, d) => has(l.days, d)).join("")].filter(Boolean).join(" ")).join(", ")}`;
  const nobody = s.lessons.filter((l) => !l.teachers.length);
  return [...s.teachers.map((t) => line(t.name, s.lessons.filter((l) => l.teachers.includes(t.id)))), ...(nobody.length ? [line("nobody", nobody)] : [])];
}
const LAYOUTS: Record<string, { sheet: string; people: string[]; bells: string[] }> = {
  "two buildings stacked": {
    sheet: `Maple K-8 Master||||||
Elementary|1st 8:05-8:50|2nd 8:52-9:37|3rd 9:39-10:24|4th 10:26-11:11|5th 11:13-11:58|
Adams|KA Reading|KA Reading|KA Math|Lunch|Planning|
Cooper|1A Writing|1A Reading|Planning|Lunch|1A Math|
Vance|7A Art 8:08|Planning|1A Art|Lunch|KA Art|
||||||
Middle|1st 8:08-9:00|2nd 9:03-9:55|3rd 9:58-10:50|4th 10:53-11:45|5th 11:48-12:40|6th 12:43-1:35
Keller|Planning|7A Reading|7B Reading|Lunch|Planning|7A Writing
Ortiz|7B Math|Planning|7A Math|Lunch|7B Pre-Algebra|Planning`,
    people: ["Adams: KA Reading 1st x2, KA Math 3rd", "Cooper: 1A Writing 1st, 1A Reading 2nd, 1A Math 5th", "Vance: 1A Art 3rd, KA Art 5th, 7A Art 1st", "Keller: 7A Reading 2nd, 7B Reading 3rd, 7A Writing 6th", "Ortiz: 7B Math 1st, 7A Math 3rd, 7B Pre-Algebra 5th"],
    bells: ["8:05-11:58", "8:08-13:35"],
  },
  "two buildings side by side": {
    sheet: `Elementary|8:05-8:50|8:52-9:37|9:39-10:24||Middle|8:08-9:00|9:03-9:55|9:58-10:50
Adams|KA Reading|KA Math|Planning||Keller|Planning|7A Reading|7B Reading
Cooper|1A Writing|Planning|1A Math||Ortiz|7B Math|Planning|7A Math`,
    people: ["Adams: KA Reading Period 1, KA Math Period 2", "Cooper: 1A Writing Period 1, 1A Math Period 3", "Keller: 7A Reading Period 2, 7B Reading Period 3", "Ortiz: 7B Math Period 1, 7A Math Period 3"],
    bells: ["8:05-10:24", "8:08-10:50"],
  },
  "week across the top": {
    sheet: `|Monday|Monday|Monday|Tuesday|Tuesday|Tuesday|Wednesday|Wednesday|Wednesday|Thursday|Thursday|Thursday|Friday|Friday|Friday
Teacher|1|2|3|1|2|3|1|2|3|1|2|3|1|2|3
Smith|5A Math|5B Math|Plan|5A Math|5B Math|Plan|5A Math|5B Math|Plan|5A Math|5B Math|Plan|5A Math|5B Math|Plan
Fox|Plan|5A PE|5B PE|Plan|5A Art|5B Art|Plan|5A PE|5B PE|Plan|5A Art|5B Art|Plan|5A PE|5B PE`,
    people: ["Smith: 5A Math Period 1, 5B Math Period 2", "Fox: 5A PE Period 2 MWF, 5A Art Period 2 TR, 5B PE Period 3 MWF, 5B Art Period 3 TR"],
    bells: ["8:00-10:36"],
  },
  "a page for each teacher": {
    sheet: `Mr. Smith|||||
|Mon|Tue|Wed|Thu|Fri
8:00-8:50|5A Math|5A Math|5A Math|5A Math|5A Math
8:53-9:43|5B Math|5B Math|5B Math|5B Math|5B Math
9:46-10:36|Planning|Planning|Planning|Planning|Planning
|||||
Coach Fox|||||
|Mon|Tue|Wed|Thu|Fri
8:00-8:50|Planning|Planning|Planning|Planning|Planning
8:53-9:43|5A PE|5A Health|5A PE|5A Health|5A PE
9:46-10:36|5B PE|5B Health|5B PE|5B Health|5B PE`,
    people: ["Mr. Smith: 5A Math Period 1, 5B Math Period 2", "Coach Fox: 5A PE Period 2 MWF, 5A Health Period 2 TR, 5B PE Period 3 MWF, 5B Health Period 3 TR"],
    bells: ["8:00-10:36"],
  },
  "15 minute rows": {
    sheet: `Time|Adams KA|Bailey KB|Cooper 1A
8:00|Morning Meeting|Morning Meeting|Morning Meeting
8:15|Reading|Reading|Math
8:30|Reading|Reading|Math
8:45|Reading|Reading|Math
9:00|Reading|Math|Math
9:15|Math|Math|Reading
9:30|Math|Math|Reading
9:45|Math|Math|Reading
10:00|Math|Reading|Reading
10:15|PE|Art|Reading
10:30|PE|Art|Reading
10:45|PE|Art|Music
11:00|Lunch|Lunch|Music
11:15|Lunch|Lunch|Music
11:30|Science|Writing|Lunch
11:45|Science|Writing|Lunch`,
    people: ["Adams: KA Morning Meeting 8:00, KA Reading 8:15 x2, KA Math 9:15 x2, KA Science 11:30", "Bailey: KB Morning Meeting 8:00, KB Reading 8:15, KB Math 9:00 x2, KB Reading 10:00, KB Writing 11:30", "Cooper: 1A Morning Meeting 8:00, 1A Math 8:15 x2, 1A Reading 9:15 x3", "nobody: KA PE 10:15 x2, KB Art 10:15 x2, 1A Music 10:45 x2"],
    bells: ["8:00-12:00"],
  },
  "room columns": {
    sheet: `Teacher|1st|1st|2nd|2nd|3rd|3rd
|Class|Rm|Class|Rm|Class|Rm
Smith|5A Math|101|5B Math|101|Planning|
Jones|5B ELA|102|Planning||5A ELA|102`,
    people: ["Smith: 5A Math 1st, 5B Math 2nd", "Jones: 5B ELA 1st, 5A ELA 3rd"],
    bells: ["8:00-10:36"],
  },
  "homeroom class on the left": {
    sheet: `Teacher|Homeroom|8:00-8:50|8:53-9:43|9:46-10:36|10:39-11:29
Adams|KA|Reading|Math|Lunch|Science
Bailey|KB|Math|Reading|Lunch|Writing
Cooper|1A|Reading|Math|Science|Lunch`,
    people: ["Adams: KA Reading Period 1, KA Math Period 2, KA Science Period 4", "Bailey: KB Math Period 1, KB Reading Period 2, KB Writing Period 4", "Cooper: 1A Reading Period 1, 1A Math Period 2, 1A Science Period 3"],
    bells: ["8:00-11:29"],
  },
  "teachers in class rows": {
    sheet: `Class|1|2|3|4
6A|Smith|Jones|Lunch|Diaz
6B|Jones|Smith|Lunch|Evans
7A|Diaz|Evans|Smith|Lunch`,
    people: ["Smith: 6A Period 1, 6B Period 2, 7A Period 3", "Jones: 6B Period 1, 6A Period 2", "Diaz: 7A Period 1, 6A Period 4", "Evans: 7A Period 2, 6B Period 4"],
    bells: ["8:00-11:29"],
  },
  "subjects down the side": {
    sheet: `Subject|1st 8:00|2nd 8:50|3rd 9:40
Math|Smith 5A|Smith 5B|Smith 6A
Science|Jones 5B|Jones 5A|Jones 6B
ELA|Diaz 6A|Diaz 6B|Diaz 5A`,
    people: ["Smith: 5A Math 1st, 5B Math 2nd, 6A Math 3rd", "Jones: 5B Science 1st, 5A Science 2nd, 6B Science 3rd", "Diaz: 6A ELA 1st, 6B ELA 2nd, 5A ELA 3rd"],
    bells: ["8:00-10:30"],
  },
  "class numbers": {
    sheet: `Teacher|Per 1|Per 2|Per 3|Per 4
Smith|Math 501|Math 502|Prep|Math 601
Jones|Sci 502|Sci 501|Sci 601|Prep`,
    people: ["Smith: 501 Math Per 1, 502 Math Per 2, 601 Math Per 4", "Jones: 502 Science Per 1, 501 Science Per 2, 601 Science Per 3"],
    bells: ["8:00-11:29"],
  },
  "subject first": {
    sheet: `TEACHER|PERIOD 1 (7:50-8:40)|PERIOD 2 (8:43-9:33)|PERIOD 3 (9:36-10:26)|LUNCH
SMITH, J.|MATH (5A) RM 101|MATH-5B|PLANNING|11:00
JONES, K.|ELA 5B|5th ELA|Hall Duty|11:30`,
    people: ["SMITH, J.: 5A Math PERIOD 1, 5B Math PERIOD 2", "JONES, K.: 5B ELA PERIOD 1, ELA PERIOD 2"],
    bells: ["7:50-10:54"],
  },
  "day titles stacked": {
    sheet: `MONDAY|||
Teacher|1st|2nd|3rd
Smith|5A Math|5B Math|Plan
Fox|Plan|5A PE|5B PE
TUESDAY|||
Teacher|1st|2nd|3rd
Smith|5A Math|5B Math|Plan
Fox|Plan|5A Art|5B Art
WEDNESDAY|||
Teacher|1st|2nd|3rd
Smith|5A Math|5B Math|Plan
Fox|Plan|5A PE|5B PE
THURSDAY|||
Teacher|1st|2nd|3rd
Smith|5A Math|5B Math|Plan
Fox|Plan|5A Art|5B Art
FRIDAY|||
Teacher|1st|2nd|3rd
Smith|5A Math|5B Math|Plan
Fox|Plan|5A PE|5B PE`,
    people: ["Smith: 5A Math 1st, 5B Math 2nd", "Fox: 5A PE 2nd MWF, 5A Art 2nd TR, 5B PE 3rd MWF, 5B Art 3rd TR"],
    bells: ["8:00-10:36"],
  },
};

describe("layouts a principal might have", () => {
  for (const [name, { sheet, people, bells }] of Object.entries(LAYOUTS)) it(name, () => {
    const { s, part } = bring(sheet);
    expect(tell(s)).toEqual(people);
    expect(s.bells.map((b) => `${clock(b.slots[0].start)}-${clock(b.slots[b.slots.length - 1].end)}`)).toEqual(bells);
    expect(review(s).filter((p) => /twice|at-lunch|no-time/.test(p.kind)).map((p) => p.text)).toEqual([]);
    expect(part).toBeGreaterThan(0.75);
  });
  it("names each building's bells", () => {
    for (const x of ["two buildings stacked", "two buildings side by side"]) expect(bring(LAYOUTS[x].sheet).s.bells.map((b) => b.name)).toEqual(["Elementary", "Middle"]);
    expect(bring(LAYOUTS["two buildings stacked"].sheet).s.name).toBe("Maple K-8 Master");
  });
  it("puts a specials class in its own grade's bells", () => {
    const { s } = bring(LAYOUTS["two buildings stacked"].sheet), k = look(s);
    for (const l of s.lessons) for (const g of l.groups) expect(k.slot.get(l.slot!)!.bell).toBe(k.grade.get(k.group.get(g)!.grade)!.bell);
  });
  it("knows a sheet of grades has no teachers in it", () => {
    const { s } = bring(`Grade|8:00-9:00|9:00-10:00|10:00-10:45|10:45-11:15|11:15-12:00
Kindergarten|Reading|Math|Specials|Lunch|Science
1st Grade|Math|Reading|Science|Lunch|Specials
2nd Grade|Specials|Reading|Math|Science|Lunch`);
    expect(s.grades.map((g) => g.name)).toEqual(["Kindergarten", "1st Grade", "2nd Grade"]);
    expect(review(s).filter((p) => p.serious).map((p) => p.text)).toEqual(["There are no teachers on this schedule yet."]);
  });
  it("turns down what isn't a schedule, and one person's own week", () => {
    expect(readGrid(cells(`Dear staff, here is the schedule for the year.
Mr. Smith has 5A for Math first period at 8:00.`))).toBe(null);
    expect(readGrid(cells("|1st|2nd|3rd\nMonday|5A Math|5B Math|Plan\nTuesday|5A Math|5B Math|Plan\nWednesday|5A Math|5B Math|Plan"))).toBe(null);
  });
  it("notices when most of the sheet was left out", () => {
    const grid = cells("|1st|2nd|3rd\nSmith|5A Math|5B Math|Plan\nFox|Plan|5A PE|5B PE"), more = Array.from({ length: 12 }, (_, i) => ["", "", "", "", `note ${i}`, `more ${i}`]);
    const wide = [...grid.map((r) => [...r, "", ""]), ...more];
    expect(used(grid, readGrid(grid)!)).toBe(1);
    expect(used(wide, readGrid(wide)!)).toBeLessThan(0.75);
  });
});
