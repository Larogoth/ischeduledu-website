import { describe, expect, it } from "vitest";
import { decodeStaff, encodeStaff, schedulesFor } from "../../../app/src/engine/staff";
import { qrRuns } from "../../../app/src/engine/qr";
import { cleanSchool } from "./clean";
import { addBell, addGroup, copyNeeds, join, moveGrade, nextName, patchTeacher, quickBells, removeBell, removeGrade, removeGroup, removeSubject, removeTeacher, setCycle, setSlots, setTeachers } from "./edit";
import { coverText, doorOf, dutyLoad, fillDuty, fillGaps, gapsFor, helpersFor, nowIn, packOf, personOf } from "./hand";
import { review } from "./review";
import { middleSchool, sampleSchool } from "./sample";
import { buildNow } from "./solve";
import { PRESETS, fromPreset, newSpecial, onDay, squeeze, troubles } from "./special";
import { has, lunchSlot, spanOf, type Duty, type School } from "./types";

const made = (s: School): School => ({ ...s, lessons: buildNow(s).lessons });
const k8 = made(sampleSchool()), mid = made(middleSchool());
const serious = (s: School) => review(s).filter((p) => p.serious).map((p) => p.text);
const duty = (more: Partial<Duty> = {}): Duty => ({ id: "d1", name: "Bus line", start: 455, end: 475, people: 2, who: [[], [], [], [], []], ...more });
/** Nothing points at something that isn't there. */
const sound = (s: School) => expect(cleanSchool(JSON.parse(JSON.stringify(s)))).toEqual(s);

describe("the staff link", () => {
  it("gives every teacher the day the board shows", () => {
    const s = { ...k8, duties: [fillDuty({ ...k8, duties: [duty()] }, "d1").duties[0]], specialDays: [fromPreset(k8, PRESETS[1])] };
    const pack = packOf(s, s.teachers.map((t) => personOf(s, t)));
    const back = decodeStaff(encodeStaff(pack));
    expect(back).toEqual(pack);
    expect(back.people).toHaveLength(25);
    const quinn = back.people.find((p) => p.name === "Quinn")!;
    const all = schedulesFor(back, quinn);
    expect(all[0].schedule.name).toBe("School day");
    expect(all.some((x) => x.schedule.name === "Two-hour delay")).toBe(true);
    for (const { schedule, plan } of all) {
      const t = s.teachers.find((x) => x.name === "Quinn")!;
      const day = [0, 1, 2, 3, 4].find((d) => has(plan.days, d))!;
      const world = plan.kind ? onDay(s, s.specialDays[0]) : s;
      const lessons = world.lessons.filter((l) => l.teachers.includes(t.id) && has(l.days, day)).map((l) => spanOf(world, l)!.start).sort((a, b) => a - b);
      expect(schedule.blocks.filter((b) => / Science$/.test(b.name)).map((b) => b.start)).toEqual(lessons);
    }

    // One teacher's own code has to scan from paper.
    for (const t of s.teachers) expect(qrRuns(`https://ischeduledu.app/app/#/import?${encodeStaff(packOf(s, [personOf(s, t)]))}`)!.size).toBeLessThanOrEqual(121);
  });
  it("puts no duties on a class's door", () => {
    const d = doorOf(k8, k8.groups[0]);
    expect(d.plans.every((p) => p.entries.every((e) => e.what !== "duty") && !p.kind)).toBe(true);
    expect(d.plans[0].entries.some((e) => e.name.includes(", Adams"))).toBe(true);
  });
});

describe("special days", () => {
  it("fit the time there is, in order, with lunch still in the day", () => {
    for (const s of [k8, mid]) for (const p of PRESETS) {
      const day = fromPreset(s, p);
      expect(troubles(s, day)).toEqual([]);
      for (const b of s.bells) {
        const { slots } = squeeze(b, day);
        expect(slots).toHaveLength(b.slots.length);
        slots.forEach((x, i) => { expect(x.end).toBeGreaterThan(x.start); if (i) expect(x.start).toBeGreaterThanOrEqual(slots[i - 1].end); });
        expect(slots[0].start).toBeGreaterThanOrEqual(b.slots[0].start + day.late);
        expect(slots[slots.length - 1].end).toBe(b.slots[b.slots.length - 1].end - day.early);
      }
      expect(serious(onDay(s, day))).toEqual([]);
    }
  });
  it("leaves out periods, even half of a double", () => {
    const long = k8.lessons.find((l) => l.len === 2)!;
    const day = newSpecial("Short", { late: 120, skip: [long.slot!] });
    const s = onDay(k8, day);
    expect(s.lessons.find((l) => l.id === long.id)).toMatchObject({ len: 1 });
    expect(s.lessons.length).toBeLessThan(k8.lessons.length);
    expect(serious(s).filter((t) => /same time|two places/.test(t))).toEqual([]);
  });
  it("says so when there's no room", () => {
    expect(troubles(k8, newSpecial("Tiny", { late: 380 }))[0]).toMatch(/isn't enough/);
  });
  it("puts an assembly in the middle of the day and moves duties along", () => {
    const s = { ...k8, duties: [duty({ who: k8.teachers.slice(0, 5).map((t) => [t.id]) })] };
    const day = newSpecial("Pep rally", { event: { name: "Pep rally", start: 780, end: 840 } });
    const { slots, error } = squeeze(s.bells[1], day);
    expect(error).toBe("");
    expect(slots.some((x) => x.start < 840 && x.end > 780)).toBe(false);
    expect(onDay(s, fromPreset(s, PRESETS[1])).duties[0]).toMatchObject({ start: 575, end: 595 });
  });
});

describe("someone is out", () => {
  it("finds free people, never the same one twice at once", () => {
    const out = ["m4", "h2"];
    const gaps = gapsFor(k8, 0, out);
    expect(gaps.length).toBeGreaterThan(6);
    const picks = fillGaps(k8, 0, out, {});
    for (const g of gaps) {
      if (g.there) continue;
      const t = k8.teachers.find((x) => x.id === picks[g.key]);
      if (!t) { expect(helpersFor(k8, 0, out, g, picks, gaps)).toEqual([]); continue; }
      expect(out).not.toContain(t.id);
      for (const l of k8.lessons.filter((x) => x.teachers.includes(t.id) && has(x.days, 0))) { const a = spanOf(k8, l)!; expect(a.start < g.end && g.start < a.end).toBe(false); }
      for (const o of gaps) if (o !== g && picks[o.key] === t.id) expect(o.start < g.end && g.start < o.end).toBe(false);
    }
    expect(coverText(k8, 0, out, picks)).toMatch(/^Out Monday: Ortiz, Cooper/);
    // Ortiz teaches 5A with Zimmer, who can carry on alone.
    expect(gaps.some((g) => g.there === "Zimmer")).toBe(true);
  });
});

describe("duties", () => {
  it("shares them out evenly to people who are free", () => {
    let s: School = { ...k8, duties: [duty({ people: 4 }), duty({ id: "d2", name: "Hall", start: 560, end: 575, people: 2 }), duty({ id: "d3", name: "Late buses", start: 870, end: 890, people: 5 })] };
    for (const d of ["d1", "d2", "d3"]) s = fillDuty(s, d);
    expect(s.duties.map((d) => d.who.map((w) => w.length))).toEqual([[4, 4, 4, 4, 4], [2, 2, 2, 2, 2], [5, 5, 5, 5, 5]]);
    expect(review(s).filter((p) => p.kind === "duty")).toEqual([]);
    const load = [...dutyLoad(s).values()];
    expect(Math.max(...load) - Math.min(...load)).toBeLessThanOrEqual(60);
  });
  it("points out a duty during class or lunch", () => {
    const t = k8.teachers[0], lunch = lunchSlot(k8, k8.grades[0])!;
    const s = { ...k8, duties: [duty({ name: "Cafeteria", start: lunch.start, end: lunch.end, who: [[t.id], [], [], [], []] })] };
    expect(review(s).filter((p) => p.kind === "duty").map((p) => p.text)).toEqual(["Adams has Cafeteria during lunch on Monday."]);
  });
});

describe("right now", () => {
  it("places every class and finds who's free", () => {
    const n = nowIn(k8, 0, 612);
    expect(n.classes.every((c) => c.part)).toBe(true);
    expect(n.classes.find((c) => c.part?.name === "PE")?.room).toBe("Gym");
    expect(n.free.length).toBeGreaterThan(0);
    expect(nowIn(k8, 0, 300)).toEqual({ classes: k8.groups.map((group) => ({ group, part: null, room: "" })), free: [] });
  });
});

describe("changing the school", () => {
  it("keeps saved schools as they are", () => { sound(k8); sound(mid); });
  it("leaves nothing behind when something goes", () => {
    const s = { ...k8, duties: [{ ...duty(), who: k8.teachers.slice(0, 5).map((t) => [t.id]) }], specialDays: [newSpecial("X", { skip: ["e3"], set: { m2: [500, 540] } })], teachers: k8.teachers.map((t) => (t.id === "h1" ? { ...t, away: ["e3", "e4@2"], lunch: "e3" } : t)) };
    sound(s);
    const steps: [string, School][] = [
      ["class", removeGroup(s, "5A")], ["grade", removeGrade(s, "g5")], ["teacher", removeTeacher(s, "h0")], ["subject", removeSubject(s, "math")], ["special", removeSubject(s, "art")],
      ["period", setSlots(s, "low", s.bells[0].slots.filter((x) => x.id !== "e3"))], ["not a class", setSlots(s, "high", s.bells[1].slots.map((x) => (x.id === "m2" ? { ...x, kind: "fixed" } : x)))],
      ["bell", removeBell(s, "low")], ["other bell", moveGrade(s, "g5", "low")], ["days", setCycle(s, "same", 1)], ["letters", setCycle(s, "letters", 2)], ["back", setCycle(setCycle(s, "same", 1), "week", 5)],
      ["grow", addGroup(s, s.grades[5])], ["copy", copyNeeds(s, s.grades[0], ["g1", "g2"])], ["bells", addBell(s, s.bells[0], "New").school],
    ];
    for (const [name, next] of steps) expect(cleanSchool(JSON.parse(JSON.stringify(next))), name).toEqual(next);
    expect(steps[0][1].teachers.find((t) => t.id === "co")!.helps).toHaveLength(1);
    expect(steps[5][1].lessons.filter((l) => !l.slot).length).toBeGreaterThan(0);
    expect(steps[8][1].lessons.filter((l) => l.groups.includes("5A") && l.slot).every((l) => l.slot![0] === "e")).toBe(true);
  });
  it("names the next class the way the others are named", () => {
    const g = k8.grades[5];
    expect(nextName(k8, g)).toBe("5C");
    expect(nextName({ ...k8, groups: [{ id: "a", name: "5-1", grade: g.id }] }, g)).toBe("5-2");
    expect(nextName({ ...k8, groups: [] }, k8.grades[0])).toBe("KA");
    expect(nextName({ ...k8, groups: [{ id: "a", name: "Smith's class", grade: g.id }] }, g)).toBe("5A");
  });
  it("makes bells from a few numbers", () => {
    const b = quickBells({ start: 475, end: 870, periods: 7, between: 3, homeroom: 10 });
    expect(b).toHaveLength(8);
    expect(b[0].start).toBe(475);
    expect(b[7].end).toBe(870);
    expect(b.slice(1).every((x, i) => x.start - b[i].end === 3)).toBe(true);
    expect(quickBells({ start: 480, end: 500, periods: 7, between: 3, homeroom: 0 })).toEqual([]);
  });
  it("joins two teachers of one class, and only on the days they share", () => {
    const l = mid.lessons.find((x) => x.groups[0] === "5A" && x.subject === "math")!;
    const s = { ...mid, lessons: [...mid.lessons, { ...l, id: "two", teachers: ["t13"], subject: "", days: 0b00111 }] };
    const j = join(s, l.id, "two");
    expect(j.lessons.filter((x) => x.slot === l.slot && x.groups[0] === "5A").map((x) => [x.days, x.teachers.length])).toEqual([[0b00111, 2], [0b11000, 1]]);
    sound(j);
  });
  it("remembers who helps where", () => {
    const l = mid.lessons.find((x) => x.groups[0] === "5A" && x.subject === "math")!;
    const s = setTeachers(patchTeacher(mid, "t13", { subjects: [], grades: [] }), l.id, [l.teachers[0], "t13"]);
    expect(s.teachers.find((t) => t.id === "t13")!.helps).toEqual([{ group: "5A", subject: "math" }]);
    expect(setTeachers(s, l.id, [l.teachers[0]]).teachers.find((t) => t.id === "t13")!.helps).toEqual([]);
  });
});

describe("reading a saved school of any quality", () => {
  it("always gives one the screens can use", () => {
    for (const raw of [null, 5, "x", [], {}, { bells: [{}] }, { bells: [{ id: "a", slots: [{ id: "b", start: 5, end: 2 }] }], grades: [{ id: "g" }], groups: [{ id: "x", grade: "nope" }], lessons: [{ id: "l", days: -1, len: 99 }], teachers: [null, 4, { id: "t", away: ["b@99", 4] }] }]) {
      const s = cleanSchool(raw);
      expect(s.bells[0].slots.length).toBeGreaterThan(0);
      expect(cleanSchool(JSON.parse(JSON.stringify(s)))).toEqual(s);
      expect(() => review(s)).not.toThrow();
    }
  });
});
