import { shortages } from "./engine/solve";
import { fill } from "./engine/advice";
import { groupsIn, lunchSlot, type School } from "./engine/types";

// How to make a master schedule, for someone who never has. The maker walks people through it and the
// website has it as a page, so the words live here once.

export interface Check { id: string; text: string; /** Looked up from the school, so nobody has to tick it. */ done?: (s: School) => boolean }
export interface Step { name: string; what: string; checks: Check[]; why: string; trap: string; /** The page where it's done. */ to: string; go: string }

const graded = (s: School) => s.grades.length > 0 && s.grades.every((g) => groupsIn(s, g.id).length > 0);
export const STEPS: Step[] = [
  {
    name: "Gather a few things", to: "/guide", go: "",
    what: "Having these in front of you means you won't have to stop and go back. You don't need student names for any of this.",
    checks: [
      { id: "g1", text: "How many classes each grade has" },
      { id: "g2", text: "Every teacher, with the subjects and grades they can teach" },
      { id: "g3", text: "First bell, last bell, and how long classes are" },
      { id: "g4", text: "Who is part-time or shared with another school" },
      { id: "g5", text: "When the cafeteria can take each grade" },
    ],
    why: "", trap: "Missing one part-time teacher. Fixing that at the end can undo everything.",
  },
  {
    name: "Set the bells", to: "/day", go: "Go to The day",
    what: "Enter the periods, or use a bell schedule already in iSchedulEDU. If the elementary and middle halves keep different times, make one for each.",
    checks: [
      { id: "b1", text: "First and last bell are right" },
      { id: "b2", text: "Homeroom and recess are marked as set times" },
      { id: "b3", text: "Each half of the building has its own bells, if it needs them" },
    ],
    why: "Everything else is measured against these.", trap: "Leaving out the minutes between classes.",
  },
  {
    name: "Place lunches", to: "/day/grades", go: "Go to The day",
    what: "Add your grades and how many classes each has. Then choose when each grade eats. Lunch is fixed by the cafeteria, so nothing else should push it around.",
    checks: [
      { id: "l1", text: "Every grade has a lunch", done: (s) => graded(s) && s.grades.every((g) => lunchSlot(s, g)) },
      { id: "l2", text: "The cafeteria isn't over capacity at any time" },
    ],
    why: "The day gets built around the things that can't move.", trap: "Putting two big grades in the cafeteria together.",
  },
  {
    name: "Place specials", to: "/classes", go: "Go to Classes",
    what: "When a whole grade goes to art, music and PE at once, all of that grade's teachers are free together. That's how you get team planning. Then list the subjects each grade takes, until its day is full.",
    checks: [
      { id: "s1", text: "Every grade has a time for specials, or you've let the maker choose", done: (s) => graded(s) && s.grades.some((g) => g.specials.slots.length > 0) },
      { id: "s2", text: "There are enough specials teachers for the classes going at once", done: (s) => graded(s) && s.grades.some((g) => g.specials.slots.length > 0) && !shortages(s).specials.length },
      { id: "s3", text: "Every grade's periods are filled", done: (s) => graded(s) && s.grades.every((g) => { const f = fill(s, g); return f.used === f.open; }) },
    ],
    why: "Specials teachers are shared by the whole school, so they have the least room to move.", trap: "Sending more classes to specials at once than there are specials teachers.",
  },
  {
    name: "Say who can teach what", to: "/teachers", go: "Go to Teachers",
    what: "List each teacher's subjects and grades. The page tells you right away if you're short, before you build anything.",
    checks: [
      { id: "t1", text: "Homeroom teachers have their own class set", done: (s) => s.teachers.some((t) => t.own) },
      { id: "t2", text: "Every subject in every grade has someone to teach it", done: (s) => graded(s) && s.teachers.length > 0 && !shortages(s).short.length },
      { id: "t3", text: "Co-teachers are on the classes they support" },
    ],
    why: "A schedule can't fix a staffing gap. Better to find it now.", trap: "Giving a teacher only the grade they have now, when they could teach two.",
  },
  {
    name: "Let it place the classes", to: "/schedule", go: "Go to Schedule",
    what: "Press Make the schedule. It fits math, reading, science and social studies around what you've set, and keeps everyone's lunch and planning.",
    checks: [
      { id: "m1", text: "Every class is placed", done: (s) => s.lessons.length > 0 && s.lessons.every((l) => l.slot) },
      { id: "m2", text: "Read any warnings" },
      { id: "m3", text: "Lock the classes you're sure about" },
    ],
    why: "With the hard parts placed, the rest is a puzzle a computer does well.", trap: "Moving classes by hand before you've looked for a lock or a rule that would do it.",
  },
  {
    name: "Look it over like a teacher", to: "/schedule", go: "Go to Schedule",
    what: "Switch to By teacher and read a few days across. Would you want this day?",
    checks: [
      { id: "o1", text: "Nobody teaches too long without a break" },
      { id: "o2", text: "Planning isn't always the last period" },
      { id: "o3", text: "New teachers don't have the hardest days" },
    ],
    why: "The rules only catch what's impossible. People catch what's unkind.", trap: "Handing it out the same day you made it.",
  },
  {
    name: "Share a draft, then hand it out", to: "/hand", go: "Go to Hand out",
    what: "Print the board or send the link to a few teachers first. When it's right, send it to everyone.",
    checks: [
      { id: "h1", text: "Two or three teachers have checked it" },
      { id: "h2", text: "The office has the poster" },
      { id: "h3", text: "Everyone has opened the link" },
    ],
    why: "Teachers spot things you can't, and they'd rather say so now.", trap: "Changing it later without updating the link and telling everyone to open it again.",
  },
];

export const isDone = (s: School | null, c: Check, ticks: string[]) => ticks.includes(c.id) || !!(s && c.done?.(s));
export const leftIn = (s: School | null, step: Step, ticks: string[]) => step.checks.filter((c) => !isDone(s, c, ticks)).length;
/** Who it's for, said plainly. */
export const FOR = "It's for elementary and middle schools, where a class of students moves through the day together. It isn't for high schools where every student has a schedule of their own.";
