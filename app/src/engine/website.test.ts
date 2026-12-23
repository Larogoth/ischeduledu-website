import { describe, expect, it } from "vitest";
import { sampleAt } from "../../../src/ui/sampleDay";

const say = (y: number, mo: number, d: number, h: number, mi: number) => {
  const s = sampleAt(new Date(y, mo - 1, d, h, mi));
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
});
