import { describe, expect, it } from "vitest";
import { BREAKS, CLASSES, fixedEvents, t, type Fixed } from "../../../src/ui/Day";
import { sampleAt, type SampleDay } from "../../../src/ui/sampleDay";
import { buildDay } from "./generate";

const say = (y: number, mo: number, d: number, h: number, mi: number, day?: SampleDay) => {
  const s = sampleAt(new Date(y, mo - 1, d, h, mi), day);
  return `${s.title} ${s.note}${s.until === null ? "" : ` (${s.until})`}`.replace("\u00a0", " ");
};

describe("the home page's sample day", () => {
  it("knows morning from evening", () => {
    expect(say(2026, 12, 22, 9, 38)).toBe("Reading 52 min left (630)"); // a Tuesday
    expect(say(2026, 12, 22, 21, 38)).toBe("School's out. Math starts tomorrow at 8:00 AM");
  });
  it("covers the rest of the day", () => {
    expect(say(2026, 12, 22, 0, 5)).toBe("Before school. Math starts at 8:00 AM");
    expect(say(2026, 12, 22, 7, 35)).toBe("Math starts in 25 min (480)");
    expect(say(2026, 12, 22, 12, 0)).toBe("Lunch 15 min left (735)");
    expect(say(2026, 12, 22, 14, 59)).toBe("Writing 1 min left (900)");
    expect(say(2026, 12, 22, 15, 0)).toBe("School's out. Math starts tomorrow at 8:00 AM");
  });
  it("skips weekends", () => {
    expect(say(2026, 12, 25, 16, 0)).toBe("School's out. Math starts Monday at 8:00 AM"); // Friday
    expect(say(2026, 12, 26, 9, 38)).toBe("No school today. Math starts Monday at 8:00 AM");
    expect(say(2026, 12, 27, 9, 38)).toBe("No school today. Math starts tomorrow at 8:00 AM");
  });
  it("follows the kind of day that was picked", () => {
    const make = (name: string, start: string, end: string, fixed: Fixed[]): SampleDay =>
      ({ name, blocks: buildDay({ start: t(start), end: t(end), classes: CLASSES.slice(0, 5), fixed: fixedEvents(fixed), passing: 0, split: false }).blocks });
    const delay = make("Two-hour delay", "10:00", "15:00", BREAKS);
    const drill = make("Fire drill", "08:00", "15:00", [["Fire drill", "10:15", "10:35"], ...BREAKS]);
    const early = make("Early release", "08:00", "12:30", [["Lunch", "11:15", "11:45"]]);
    expect(say(2026, 12, 22, 21, 38, delay)).toBe("Two-hour delay tomorrow. Math starts at 10:00 AM");
    expect(say(2026, 12, 26, 9, 38, delay)).toBe("Two-hour delay Monday. Math starts at 10:00 AM"); // Saturday
    expect(say(2026, 12, 22, 7, 0, delay)).toBe("Two-hour delay. Math starts at 10:00 AM");
    expect(say(2026, 12, 22, 9, 38, delay)).toBe("Math starts in 22 min (600)");
    expect(say(2026, 12, 22, 21, 38, drill)).toBe("Fire drill tomorrow. Math starts at 8:00 AM");
    expect(say(2026, 12, 22, 10, 20, drill)).toBe("Fire drill 15 min left (635)");
    expect(say(2026, 12, 22, 13, 0, early)).toBe("School's out. Math starts tomorrow at 8:00 AM");
    expect(say(2026, 12, 22, 16, 0, early)).toBe("Early release tomorrow. Math starts at 8:00 AM");
  });
});
