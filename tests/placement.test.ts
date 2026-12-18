import { describe, expect, it } from "vitest";
import { QUESTIONS, publicQuestions, scorePlacement } from "../server/placement";
import { UNITS, startUnitIndex, trackForDay } from "../server/syllabus";

const correct = (levels: string[]) =>
  Object.fromEntries(QUESTIONS.filter((q) => levels.includes(q.level)).map((q) => [q.id, q.answer]));

describe("placement", () => {
  it("hides answers from the client", () => {
    expect(publicQuestions().every((q) => !("answer" in q))).toBe(true);
  });
  it("places at the highest level passed without gaps", () => {
    expect(scorePlacement(correct(["A1", "A2"])).achieved).toBe("A2");
    expect(scorePlacement(correct(["A1", "B1"])).achieved).toBe("A1");
    expect(scorePlacement({}).achieved).toBeNull();
    expect(scorePlacement(correct(["A1", "A2", "B1", "B2"])).achieved).toBe("B2");
  });
  it("starts the syllabus one level above the achieved level", () => {
    expect(UNITS[startUnitIndex(null)].level).toBe("A1");
    expect(UNITS[startUnitIndex("A2")].level).toBe("B1");
    expect(startUnitIndex("B2")).toBe(UNITS.length - 1);
  });
  it("rotates tracks by day", () => {
    const a = trackForDay(["gym", "games"], "2027-01-01");
    const b = trackForDay(["gym", "games"], "2027-01-02");
    expect(new Set([a, b])).toEqual(new Set(["gym", "games"]));
  });
});
