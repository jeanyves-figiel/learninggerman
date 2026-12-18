/**
 * Spaced repetition, a small SM-2 variant.
 * Grades: 0 again, 1 hard, 2 good, 3 easy.
 */
export type SrsState = { interval_days: number; ease: number; reps: number; lapses: number };
export type Grade = 0 | 1 | 2 | 3;

const DAY = 86_400_000;
const AGAIN_DELAY = 60_000; // a failed card comes back in the same session

export function schedule(state: SrsState, grade: Grade, now: number): SrsState & { due_at: number } {
  let { interval_days, ease, reps, lapses } = state;

  if (grade === 0) {
    return { interval_days: 0, ease: Math.max(1.3, ease - 0.2), reps: 0, lapses: lapses + 1, due_at: now + AGAIN_DELAY };
  }

  if (grade === 1) {
    interval_days = Math.max(1, Math.round(interval_days * 1.2));
    ease = Math.max(1.3, ease - 0.15);
  } else {
    if (reps === 0) interval_days = 1;
    else if (reps === 1) interval_days = 3;
    else interval_days = Math.round(interval_days * ease);
    if (grade === 3) {
      interval_days = Math.round(Math.max(interval_days + 1, interval_days * 1.3));
      ease = ease + 0.15;
    }
  }
  return { interval_days, ease, reps: reps + 1, lapses, due_at: now + interval_days * DAY };
}
