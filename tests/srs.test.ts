import { describe, expect, it } from "vitest";
import { schedule } from "../server/srs";

const fresh = { interval_days: 0, ease: 2.5, reps: 0, lapses: 0 };
const DAY = 86_400_000;

describe("schedule", () => {
  it("brings a failed card back within the session", () => {
    const s = schedule({ ...fresh, reps: 3, interval_days: 10 }, 0, 0);
    expect(s).toMatchObject({ reps: 0, interval_days: 0, lapses: 1, ease: 2.3, due_at: 60_000 });
  });
  it("grows good intervals 1, 3, then by ease", () => {
    const a = schedule(fresh, 2, 0);
    const b = schedule(a, 2, 0);
    const c = schedule(b, 2, 0);
    expect([a.interval_days, b.interval_days, c.interval_days]).toEqual([1, 3, 8]);
    expect(c.due_at).toBe(8 * DAY);
  });
  it("makes easy longer and hard shorter than good", () => {
    const base = { ...fresh, reps: 2, interval_days: 3 };
    expect(schedule(base, 3, 0).interval_days).toBeGreaterThan(schedule(base, 2, 0).interval_days);
    expect(schedule(base, 1, 0).interval_days).toBeLessThan(schedule(base, 2, 0).interval_days);
  });
  it("never drops ease below 1.3", () => {
    let s = { ...fresh, ease: 1.35 };
    for (let i = 0; i < 5; i++) s = schedule(s, 0, 0);
    expect(s.ease).toBe(1.3);
  });
});
