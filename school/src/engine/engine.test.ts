import { describe, expect, it } from "vitest";
import { advise } from "./advice";
import { choicesFor, fitAround } from "./move";
import { review } from "./review";
import { middleSchool, need, sampleSchool, slots, teacher } from "./sample";
import { attempt, buildNow, random, shortages } from "./solve";
import { count, look, type School } from "./types";

const serious = (s: School) => review(s).filter((p) => p.serious).map((p) => p.text);
const made = (s: School, seed = 1): School => { const r = buildNow(s, { seed }); return { ...s, lessons: r.lessons }; };

describe("kindergarten to 8th in one building", () => {
  const s = made(sampleSchool());
  it("comes out whole", () => {
    expect(review(s).map((p) => p.text)).toEqual([]);
    expect(s.lessons.every((l) => l.slot && l.teachers.length)).toBe(true);
  });
  it("lets each elementary teacher keep their class", () => {
    for (const l of s.lessons) if (/^[K1-4]/.test(l.groups[0]) && !look(s).subject.get(l.subject)!.special) expect(look(s).teacher.get(l.teachers[0])!.own).toBe(l.groups[0]);
  });
  it("gives every class one special a day and never the same one all week", () => {
    for (const g of s.groups) {
      const mine = s.lessons.filter((l) => l.groups.includes(g.id) && look(s).subject.get(l.subject)!.special);
      expect(mine.reduce((m, l) => m + count(l.days), 0)).toBe(5);
      expect(new Set(mine.map((l) => l.slot)).size).toBe(1);
      expect(new Set(mine.map((l) => l.subject)).size).toBe(4);
    }
  });
  it("shows where a class can go in well under a second", () => {
    const from = Date.now();
    const some = s.lessons.filter((_, i) => i % 9 === 0);
    for (const l of some) choicesFor(s, l);
    console.log("choices", Math.round((Date.now() - from) / some.length), "ms each");
    expect((Date.now() - from) / some.length).toBeLessThan(300);
  });
});

describe("a middle school", () => {
  const s = made(middleSchool());
  it("comes out whole", () => {
    expect(review(s).map((p) => p.text)).toEqual([]);
    expect(s.lessons.every((l) => l.slot && l.teachers.length)).toBe(true);
  });
  it("sends every class to each special in turn", () => {
    const special = s.lessons.filter((l) => l.groups.includes("5A") && look(s).subject.get(l.subject)!.special);
    expect(special.reduce((n, l) => n + count(l.days), 0)).toBe(5);
    expect(new Set(special.map((l) => l.subject)).size).toBe(4);
  });
  it("moves a class and leaves nobody without lunch or planning", () => {
    for (const l of s.lessons.filter((_, i) => i % 3 === 0)) {
      for (const c of choicesFor(s, l)) {
        if (!c.result) { expect(c.why).not.toBe(""); continue; }
        const after = { ...s, lessons: c.result.lessons };
        expect(serious(after)).toEqual([]);
        expect(after.lessons.find((x) => x.id === l.id)!.slot).toBe(c.slot);
        expect(after.lessons.filter((x) => { const y = s.lessons.find((z) => z.id === x.id)!; return y.slot !== x.slot || y.days !== x.days; }).length).toBe(c.result.others.length + 1);
      }
    }
  });
});

/** A school nobody designed, with enough teachers to run it. */
export function anySchool(seed: number): School {
  const r = random(seed), pick = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const cycle = (["same", "week", "letters"] as const)[pick(0, 2)];
  const days = cycle === "same" ? 1 : cycle === "week" ? 5 : pick(2, 4);
  const two = r() < 0.4; // some grades keep other times
  const per = pick(6, 8);
  const row = (from: number, long: number, lunchAt: number, id: string) => {
    const out: [string, string, string, "class" | "lunch"][] = [];
    let at = from;
    const f = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
    for (let i = 0; i < per; i++) {
      if (lunchAt === i) { out.push(["Lunch", f(at), f(at + 30), "lunch"]); at += 33; }
      out.push([`${i + 1}`, f(at), f(at + long), "class"]);
      at += long + 3;
    }
    return { id, name: id, slots: slots(out, id) };
  };
  const bells = two ? [row(480, 45, 3, "low"), row(470, 47, 4, "high")] : [row(480, 45, -1, "main")];
  const G = pick(1, 4);
  const core = ["math", "ela", "sci", "ss"];
  const groups = Array.from({ length: G }, (_, g) => Array.from({ length: pick(1, 5) }, (_, i) => ({ id: `${g}${"ABCDE"[i]}`, name: `${g}${"ABCDE"[i]}`, grade: `${g}` }))).flat();
  const most = Math.max(...Array.from({ length: G }, (_, g) => groups.filter((x) => x.grade === `${g}`).length));
  const open = two ? per : per - 1;
  const ask = open - 1; // one period is for specials
  const grades = Array.from({ length: G }, (_, g) => {
    const needs = core.slice(0, Math.min(4, ask)).map((x) => need(x, days));
    let room = ask - needs.length;
    // Five classes with doubles and one teacher for everything else can't be done, whoever tries.
    if (room > 0 && r() < 0.5 && groups.filter((c) => c.grade === `${g}`).length < 5) { needs[1].len = 2; room--; }
    if (room > 0 && days > 1) { const a = pick(1, days - 1); needs.push(need("lab", a), need("read", days - a)); }
    return { id: `${g}`, name: `Grade ${g}`, bell: two ? (g % 2 ? "high" : "low") : "main", lunch: two ? null : `main${2 + (g % 3)}`, needs, specials: { slots: [null], from: [], together: r() < 0.8 } };
  });
  const teachers: School["teachers"] = [];
  const cap = open - 1;
  for (const x of [...core, "lab", "read"]) {
    for (const g of grades) {
      const load = g.needs.filter((n) => n.subject === x).reduce((n, y) => n + y.days * y.len, 0) * groups.filter((c) => c.grade === g.id).length;
      for (let i = 0; i < Math.ceil(load / ((cap - (x === "ela" ? 1 : 0)) * days)); i++) teachers.push(teacher(`${x}${g.id}${i}`, `${x}${g.id}${i}`, [x], [g.id]));
    }
  }
  for (let i = 0; i < most; i++) teachers.push(teacher(`sp${i}`, `Special ${i}`, [["pe", "art", "music"][i % 3]], []));
  return { v: 1, id: "test", name: "Any", how: "scratch", from: "", to: "", specialDays: [], ticks: [], cycle, days, bells, grades, groups, teachers, lessons: [], duties: [],
    subjects: [...[...core, "lab", "read"].map((id) => ({ id, name: id, special: false, atOnce: 1 })), ...["pe", "art", "music"].map((id) => ({ id, name: id, special: true, atOnce: 1 }))] };
}

describe("schools nobody designed", () => {
  it("fits everything, and the checker agrees", () => {
    const bad: string[] = [];
    for (let i = 1; i <= 150; i++) {
      const s = anySchool(i);
      const short = shortages(s);
      let r = attempt(s, {}, 1);
      for (let n = 2; n < 80 && r.left; n++) r = attempt(s, {}, n);
      const after = { ...s, lessons: r.lessons };
      const p = review(after);
      if (r.left || r.unstaffed || p.some((x) => x.serious)) bad.push(`${i}: left ${r.left}, unstaffed ${r.unstaffed}, short ${short.short.length}, ${s.cycle}${s.days} g${s.grades.length} c${s.groups.length} t${s.teachers.length} bells ${s.bells.length} | ${p.slice(0, 2).map((x) => x.text).join(" / ")}`);
    }
    expect(bad).toEqual([]);
  }, 300_000);
});

describe("when it can't be done", () => {
  it("finds changes that would work", () => {
    // Five classes, each with a double, and exactly enough teachers: around this lunch it doesn't divide.
    const s = middleSchool();
    s.cycle = "same"; s.days = 1;
    s.grades = [{ ...s.grades[0], lunch: "p3", specials: { slots: [null], from: [], together: true } }];
    s.groups = ["5A", "5B", "5C", "5D", "5E"].map((x) => ({ id: x, name: x, grade: "5" }));
    s.teachers = [["m", "math"], ["e1", "ela"], ["e2", "ela"], ["e3", "ela"], ["s", "sci"], ["h", "ss"]].map(([id, x]) => teacher(id, id, [x], ["5"]))
      .concat(["pe", "art", "music", "stem", "pe"].map((x, i) => teacher(`sp${i}`, `sp${i}`, [x], [])));
    const r = buildNow(s);
    expect(r.left).toBeGreaterThan(0);
    const run = advise({ ...s, lessons: r.lessons });
    let got = run.next();
    while (!got.done) got = run.next();
    expect(got.value.length).toBeGreaterThan(0);
    for (const idea of got.value) expect(serious(made(idea.school))).toEqual([]);
    console.log(got.value.map((x) => x.text));
  }, 30_000);
});

describe("things schools ask for", () => {
  it("keeps locked classes where they are", () => {
    const s = made(middleSchool());
    const some = s.lessons.filter((_, i) => i % 7 === 0).map((l) => l.id);
    const lockedOnes = { ...s, lessons: s.lessons.map((l) => (some.includes(l.id) ? { ...l, locked: true } : l)) };
    const again = made(lockedOnes, 5);
    for (const id of some) expect(again.lessons.find((l) => l.id === id)).toEqual(lockedOnes.lessons.find((l) => l.id === id));
    expect(serious(again)).toEqual([]);
  });
  it("gives a teacher their own class", () => {
    const s = middleSchool();
    s.teachers = s.teachers.filter((t) => !t.grades.includes("5") || t.grades.length > 1);
    for (const g of ["5A", "5B", "5C", "5D"]) s.teachers.push(teacher(`own${g}`, `Own ${g}`, ["math", "ela", "sci", "ss"], ["5"], { own: g }));
    const r = made(s);
    expect(serious(r)).toEqual([]);
    expect(r.lessons.filter((l) => l.groups[0] === "5B" && !look(r).subject.get(l.subject)!.special && l.teachers[0] !== "own5B").length).toBe(0);
  });
  it("puts a co-teacher in the room", () => {
    const s = middleSchool();
    s.teachers.push(teacher("co", "Underwood", [], ["5", "6"], { helps: [{ group: "5A", subject: "math" }, { group: "6B", subject: "ela" }, { group: "5C", subject: "sci" }] }));
    const r = made(s);
    expect(serious(r)).toEqual([]);
    expect(r.lessons.filter((l) => l.teachers.includes("co")).map((l) => `${l.groups[0]} ${l.subject}`).sort()).toEqual(["5A math", "5C sci", "6B ela"]);
  });
  it("works around a part-time teacher", () => {
    const s = middleSchool();
    const q = s.teachers.find((t) => t.name === "Nash")!;
    q.away = ["p1", "p2"];
    const r = made(s);
    expect(serious(r)).toEqual([]);
  });
  it("says what it can't staff, and who could help", () => {
    const s = middleSchool();
    s.teachers = s.teachers.filter((t) => t.name !== "Alvarez");
    const { short } = shortages(s);
    expect(short).toHaveLength(1);
    expect(short[0]).toMatchObject({ grade: "5", subject: "math", classes: 4 });
    const r = buildNow(s);
    expect(r.unstaffed).toBe(4);
    expect(r.left).toBe(0);
  });
  it("is quick", () => {
    const s = middleSchool();
    const from = Date.now();
    for (let i = 0; i < 10; i++) attempt(s, {}, i);
    expect((Date.now() - from) / 10).toBeLessThan(120);
  });
  it("moves a class onto a clash only when it can be settled", () => {
    const s = made(middleSchool());
    const l = s.lessons.find((x) => x.subject === "math" && x.groups[0] === "5A")!;
    expect(fitAround(s, { ...l, slot: "p3" })?.lessons ?? null).toBe(null); // that's 5th grade's lunch
  });
});
