import { describe, expect, it } from "vitest";
import { cleanData, emptyData } from "./defaults";
import { planFor } from "./resolve";
import { daysLabel, decodeStaff, encodeStaff, isStaffLink, moveIn, pack, schedulesFor, specialsFor, type Entry, type Pack } from "./staff";

const e = (name: string, start: number, end: number, what: Entry["what"] = "class"): Entry => ({ name, start, end, what });
const school = (more: Partial<Pack> = {}): Pack => ({
  school: "Maple Street", cycle: "week", days: 5, from: "", to: "", people: [
    { name: "Quinn", plans: [
      { days: 0b10101, kind: "", entries: [e("5A Science", 480, 530), e("Planning", 533, 583, "quiet"), e("Lunch", 660, 690, "lunch"), e("Hall duty", 470, 480, "duty")] },
      { days: 0b01010, kind: "", entries: [e("5B Science", 480, 530), e("5A Science", 533, 583)] },
      { days: 0b11111, kind: "Two-hour delay", entries: [e("5A Science", 600, 630)] },
    ] },
    { name: "Ochoa-Núñez 😀", plans: [{ days: 0b11111, kind: "", entries: [e("KA Art", 480, 530)] }] },
  ], ...more,
});
const MON = "2026-03-02", TUE = "2026-03-03";

describe("a link for the whole staff", () => {
  it("comes back the way it went", () => {
    const link = `https://ischeduledu.app/app/#/import?${encodeStaff(school())}`;
    expect(isStaffLink(link)).toBe(true);
    expect(decodeStaff(link)).toEqual(school());
  });
  it("isn't mixed up with a normal schedule link", () => {
    expect(isStaffLink("https://ischeduledu.app/import?data=abc&v=3")).toBe(false);
  });
  it("turns down damaged links and drops nonsense inside them", () => {
    expect(() => decodeStaff("school=abc")).toThrow(/damaged/);
    expect(() => decodeStaff(encodeStaff(school()).slice(0, 60))).toThrow(/damaged/);
    expect(() => decodeStaff(`school=${pack([2])}`)).toThrow(/newer/);
    expect(() => decodeStaff(`school=${pack({ a: 1 })}`)).toThrow();
    expect(() => decodeStaff(`school=${pack([1, "X", 0, 1, "", "", [""], ["0A"], [500, 400], [["A", [1, 0, 0, 0]]]])}`)).toThrow(/nobody/);
    const odd = decodeStaff(`school=${pack([1, { x: 1 }, 9, 99, "no", 4, null, ["0Math", "9Bad", "0"], [480, 530], [["A", [1, 0, 0, 0, 1, 0, 2, 0, 7, 7]], null, "x", ["B", null, [0, 0, 0, 0]]]])}`);
    expect(odd.people).toEqual([{ name: "A", plans: [{ days: 1, kind: "", entries: [e("Math", 480, 530)] }] }]);
    expect(odd.cycle).toBe("same");
    expect(odd.days).toBe(1);
  });
  it("stops a link made to fill the memory", () => {
    expect(() => decodeStaff(`school=${pack("0".repeat(9_000_000))}`)).toThrow(/damaged/);
  });
});

describe("moving in", () => {
  it("names the days and keeps a class the same color all week", () => {
    const p = school();
    const all = schedulesFor(p, p.people[0]);
    expect(all.map((x) => x.schedule.name)).toEqual(["Mon, Wed, Fri", "Tue, Thu", "Two-hour delay"]);
    const color = (i: number) => all[i].schedule.blocks.find((b) => b.name === "5A Science")!.color;
    expect(color(1)).toBe(color(0));
    expect(color(2)).toBe(color(0));
    expect(all[0].schedule.blocks.find((b) => b.name === "Hall duty")!.duty).toBe("me");
    expect(daysLabel({ cycle: "letters", days: 3 }, 0b101)).toBe("A and C days");
    expect(daysLabel({ cycle: "week", days: 5 }, 0b100)).toBe("Wednesday");
  });
  it("fills the week", () => {
    const p = school();
    const d = cleanData({ ...emptyData(), ...moveIn(emptyData(), p, p.people[0], true) });
    expect(planFor(d, MON).title).toBe("Mon, Wed, Fri");
    expect(planFor(d, TUE).title).toBe("Tue, Thu");
    expect(planFor(d, "2026-03-01").blocks).toEqual([]);
    expect(d.schedules[0].from).toBe("Maple Street|Quinn");
  });
  it("replaces an older copy in place and leaves other schedules alone", () => {
    const p = school();
    let d = cleanData({ ...emptyData(), schedules: [{ id: "mine", name: "Tue, Thu", blocks: [{ id: "x", name: "Mine", start: 1, end: 9, color: "#5BB8FF" }] }] });
    d = cleanData({ ...d, ...moveIn(d, p, p.people[0], true) });
    expect(d.schedules.map((s) => s.name)).toEqual(["Tue, Thu", "Mon, Wed, Fri", "Tue, Thu 2", "Two-hour delay"]);
    const id = d.week[1].plan;
    d.swaps[TUE] = d.schedules[3].id;
    const newer = school();
    newer.people[0].plans = [{ days: 0b10101, kind: "", entries: [e("5A Science", 490, 540)] }];
    d = cleanData({ ...d, ...moveIn(d, newer, newer.people[0], true) });
    expect(d.schedules.map((s) => s.name)).toEqual(["Tue, Thu", "Mon, Wed, Fri"]);
    expect(d.week[1].plan).toBe(id);
    expect(d.schedules[1].blocks[0].start).toBe(490);
    expect(d.week[2].plan).toBe(null);
    expect(d.swaps).toEqual({});
  });
  it("sets up A/B days, with the dates when the office gave them", () => {
    const p = school({ cycle: "letters", days: 2, from: "2026-08-12", to: "2027-05-21", people: [{ name: "Vance", plans: [{ days: 1, kind: "", entries: [e("5A Art", 480, 530)] }, { days: 2, kind: "", entries: [e("5B Art", 480, 530)] }] }] });
    const d = cleanData({ ...emptyData(), ...moveIn(emptyData(), p, p.people[0], true) });
    expect(d.rotation).toMatchObject({ on: true, days: 2, start: "2026-08-12", end: "2027-05-21" });
    expect(planFor(d, "2026-08-12").title).toBe("A day");
    expect(planFor(d, "2026-08-13").title).toBe("B day");
  });
  it("has the delay ready on the days it's for", () => {
    const p = school();
    p.people[0].plans[2].days = 0b00001;
    p.people[0].plans.push({ days: 0b11110, kind: "Two-hour delay", entries: [e("5B Science", 600, 640)] });
    const d = cleanData(JSON.parse(JSON.stringify({ ...emptyData(), ...moveIn(emptyData(), p, p.people[0], true) })));
    const names = (iso: string, letter: string | null = null) => specialsFor(d, iso, letter).map((s) => s.blocks[0].name);
    expect(names(MON)).toEqual(["5A Science"]);
    expect(names(TUE)).toEqual(["5B Science"]);
    expect(names("2026-03-01")).toEqual([]);
    expect(specialsFor(d, MON, null)[0].special).toEqual({ name: "Two-hour delay", cycle: "week", days: 1 });
    const ab = { ...d, schedules: [{ ...d.schedules[0], special: { name: "Delay", cycle: "letters" as const, days: 2 } }] };
    expect(specialsFor(ab, MON, "A")).toEqual([]);
    expect(specialsFor(ab, MON, "B")).toHaveLength(1);
    expect(specialsFor(ab, MON, null)).toEqual([]);
    expect("special" in cleanData({ schedules: [{ id: "a", blocks: [], special: { name: "X", cycle: "no", days: 1 } }] }).schedules[0]).toBe(false);
  });
  it("can be added without changing the week", () => {
    const p = school();
    let d = emptyData();
    d = { ...d, ...moveIn(d, p, p.people[1], true) };
    const week = d.week;
    d = { ...d, ...moveIn(d, p, p.people[0], false) };
    expect(d.week).toEqual(week);
    expect(d.schedules).toHaveLength(4);
  });
});
