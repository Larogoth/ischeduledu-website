import { expect, test } from "vitest";
import { pileUp } from "./pile";

const walk = (...routes: string[]) => routes.reduce(pileUp, ["/start"]);

test("the guide and Right now open over a page, and everything else replaces it", () => {
  expect(walk("/schedule")).toEqual(["/schedule"]);
  expect(walk("/schedule", "/guide")).toEqual(["/schedule", "/guide"]);
  expect(walk("/schedule", "/now", "/guide")).toEqual(["/schedule", "/now", "/guide"]);
  expect(walk("/schedule", "/now", "/guide", "/teachers")).toEqual(["/teachers"]);
  expect(walk("/guide")).toEqual(["/start", "/guide"]);
});

test("pressing one that's already open underneath goes back down to it", () => {
  expect(walk("/schedule", "/now", "/guide", "/now")).toEqual(["/schedule", "/now"]);
  expect(walk("/day/grades", "/guide", "/now", "/guide")).toEqual(["/day/grades", "/guide"]);
  expect(walk("/day/grades", "/guide", "/day/grades")).toEqual(["/day/grades"]);
});
