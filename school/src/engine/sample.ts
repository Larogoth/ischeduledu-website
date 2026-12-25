import type { Grade, Need, School, Slot, Subject, Teacher } from "./types";

// Made-up schools: one for people who want to look around first, one for the tests.

const t = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
export const slots = (rows: [string, string, string, Slot["kind"]?][], id = "p"): Slot[] => rows.map(([name, a, b, kind = "class"], i) => ({ id: `${id}${i}`, name, start: t(a), end: t(b), kind }));
let n = 0;
export const need = (subject: string, days: number, len = 1, only: string[] = []): Need => ({ id: `n${n++}`, subject, days, len, only });
export const teacher = (id: string, name: string, subjects: string[], grades: string[], more: Partial<Teacher> = {}): Teacher =>
  ({ id, name, room: "", subjects, grades, own: null, planning: 1, away: [], lunch: null, helps: [], ...more });
const subject = (id: string, name: string, special = false): Subject => ({ id, name, special, atOnce: 1 });

/** Kindergarten to 8th in one building: two sets of bell times and one team of specials teachers. */
export function sampleSchool(): School {
  const low = { id: "low", name: "Elementary", slots: slots([
    ["Homeroom", "7:55", "8:05", "fixed"], ["1st", "8:05", "8:50"], ["2nd", "8:52", "9:37"], ["3rd", "9:39", "10:24"], ["4th", "10:26", "11:11"],
    ["5th", "11:13", "11:58"], ["6th", "12:00", "12:45"], ["7th", "12:47", "13:32"], ["8th", "13:34", "14:19"], ["Pack up", "14:19", "14:30", "fixed"],
  ], "e") };
  const high = { id: "high", name: "Middle grades", slots: slots([
    ["Homeroom", "7:55", "8:05", "fixed"], ["1st", "8:08", "9:00"], ["2nd", "9:03", "9:55"], ["3rd", "9:58", "10:50"], ["4th", "10:53", "11:45"],
    ["5th", "11:48", "12:40"], ["6th", "12:43", "13:35"], ["7th", "13:38", "14:30"],
  ], "m") };
  const specials = () => ({ slots: [null], from: [], together: true });
  const names = ["Kindergarten", "1st Grade", "2nd Grade", "3rd Grade", "4th Grade", "5th Grade", "6th Grade", "7th Grade", "8th Grade"];
  const grades = names.map((name, i): Grade => (i < 5
    ? { id: `g${i}`, name, bell: "low", lunch: ["e4", "e4", "e5", "e5", "e6"][i], specials: specials(), needs: [need("read", 5, 2), need("write", 5), need("math", 5), need("sci", 3), need("ss", 2), need("small", 5)] }
    : { id: `g${i}`, name, bell: "high", lunch: i < 7 ? "m4" : "m5", specials: specials(), needs: [need("read", 5, 2), need("math", 5), need("sci", 5), need("ss", 5)] }));
  const letter = (i: number) => (i ? `${i}` : "K");
  const groups = grades.flatMap((g, i) => ["A", "B"].map((x) => ({ id: `${letter(i)}${x}`, name: `${letter(i)}${x}`, grade: g.id })));
  const home = ["Adams", "Bailey", "Cooper", "Diaz", "Evans", "Fisher", "Garcia", "Hayes", "Irwin", "Jenkins"];
  const middle: [string, string, string[]][] = [
    ["Keller", "read", ["g5"]], ["Lawson", "read", ["g6"]], ["Mercer", "read", ["g7"]], ["Nolan", "read", ["g8"]], ["Ortiz", "math", ["g5", "g6"]], ["Parker", "math", ["g7", "g8"]],
    ["Quinn", "sci", ["g5", "g6"]], ["Reed", "sci", ["g7", "g8"]], ["Sutton", "ss", ["g5", "g6"]], ["Turner", "ss", ["g7", "g8"]],
  ];
  return {
    v: 1, id: "sample", name: "Sample K-8 School", how: "sample", cycle: "week", days: 5, from: "", to: "", bells: [low, high], grades, groups,
    subjects: [subject("read", "Reading"), subject("write", "Writing"), subject("math", "Math"), subject("sci", "Science"), subject("ss", "Social Studies"), subject("small", "Small Groups"),
      subject("pe", "PE", true), subject("art", "Art", true), subject("music", "Music", true), subject("stem", "STEM", true)],
    teachers: [
      ...home.map((name, i) => teacher(`h${i}`, name, ["read", "write", "math", "sci", "ss", "small"], [`g${Math.floor(i / 2)}`], { own: groups[i].id, room: `${101 + i}` })),
      ...middle.map(([name, x, g], i) => teacher(`m${i}`, name, [x], g, { room: `${201 + i}` })),
      ...[["Underwood", "pe", "Gym"], ["Vance", "art", "Art room"], ["Walsh", "music", "Music room"], ["Young", "stem", "Lab"]].map(([name, x, room], i) => teacher(`s${i}`, name, [x], [], { room })),
      teacher("co", "Zimmer", [], ["g5", "g6"], { room: "210", helps: [{ group: "5A", subject: "math" }, { group: "6B", subject: "math" }, { group: "5A", subject: "read" }] }),
    ],
    lessons: [], duties: [], specialDays: [], ticks: [],
  };
}

/** Three middle grades with four classes each. */
export function middleSchool(): School {
  const bell = { id: "main", name: "Bell schedule", slots: slots([
    ["Homeroom", "7:55", "8:05", "fixed"], ["1st", "8:08", "9:02"], ["2nd", "9:05", "9:59"], ["3rd", "10:02", "10:56"], ["4th", "10:59", "11:53"],
    ["5th", "11:56", "12:50"], ["6th", "12:53", "13:47"], ["7th", "13:50", "14:44"],
  ]) };
  const grade = (id: string, name: string, lunch: string, special: string): Grade => ({ id, name, bell: "main", lunch, specials: { slots: [special], from: [], together: true },
    needs: [need("math", 5), need("ela", 5, 2), need("sci", 5), need("ss", 5)] });
  const people: [string, string[], string[]][] = [
    ["Alvarez", ["math"], ["5"]], ["Brooks", ["ela"], ["5"]], ["Carter", ["ela"], ["5"]], ["Dawson", ["sci"], ["5", "6"]], ["Ellis", ["ss"], ["5", "6"]],
    ["Foster", ["math"], ["6"]], ["Grant", ["ela"], ["6"]], ["Hughes", ["ela"], ["6"]], ["Ingram", ["sci", "math"], ["6", "7"]], ["Jensen", ["ss"], ["6", "7"]],
    ["Keller", ["math"], ["7"]], ["Lopez", ["ela"], ["7"]], ["Morgan", ["ela"], ["7"]], ["Nash", ["sci"], ["7"]], ["Owens", ["ss"], ["5", "7"]],
  ];
  return {
    v: 1, id: "sample", name: "Middle", how: "scratch", cycle: "week", days: 5, from: "", to: "", bells: [bell],
    grades: [grade("5", "5th Grade", "p3", "p1"), grade("6", "6th Grade", "p4", "p7"), grade("7", "7th Grade", "p5", "p6")],
    groups: ["5A", "5B", "5C", "5D", "6A", "6B", "6C", "6D", "7A", "7B", "7C", "7D"].map((x) => ({ id: x, name: x, grade: x[0] })),
    subjects: [subject("math", "Math"), subject("ela", "Reading"), subject("sci", "Science"), subject("ss", "Social Studies"), subject("pe", "PE", true), subject("art", "Art", true), subject("music", "Music", true), subject("stem", "STEM", true)],
    teachers: [
      ...people.map(([name, subjects, grades], i) => teacher(`t${i}`, name, subjects, grades, { room: `${100 + i}` })),
      ...[["Price", "pe"], ["Quinn", "art"], ["Reyes", "music"], ["Stone", "stem"]].map(([name, x], i) => teacher(`s${i}`, name, [x], [])),
    ],
    lessons: [], duties: [], specialDays: [], ticks: [],
  };
}

/** A try that turned out well, so the sample opens right away and looks the same each time. */
export const SAMPLE_SEED = 128;
