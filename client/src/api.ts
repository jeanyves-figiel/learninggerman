import type { CaptureItem, Card, Lesson, Profile } from "../../server/schemas";

export type { CaptureItem, Card, Lesson, Profile };

export type Unit = { id: string; level: string; grammar: string; canDo: string };

export type AppState = {
  demo: boolean;
  profile: Profile | null;
  placed: boolean;
  level: string;
  unit: Unit;
  unitNumber: number;
  unitCount: number;
  due: number;
  cards: number;
  reviewedToday: number;
  lessonDone: boolean;
  streak: number;
};

export type LessonRow = { id: number; track: string; content: Lesson; completed_at: number | null; unit: Unit };

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? `Request failed (${res.status})`, res.status);
  return data as T;
}

export const api = {
  login: (passcode: string) => call<{ ok: true }>("POST", "/login", { passcode }),
  state: () => call<AppState>("GET", "/state"),
  saveProfile: (p: Partial<Profile>) => call<{ added: number }>("PUT", "/profile", p),
  placement: () => call<{ questions: { id: string; level: string; prompt: string; options: string[] }[] }>("GET", "/placement"),
  submitPlacement: (answers: Record<string, number>) =>
    call<{ achieved: string | null; perLevel: Record<string, number>; startsAt: Unit }>("POST", "/placement", { answers }),
  lessonToday: () => call<LessonRow>("GET", "/lesson/today"),
  completeLesson: (id: number, score: number) =>
    call<{ added: number; advanced: boolean }>("POST", `/lesson/${id}/complete`, { score }),
  capture: (body: { text?: string; images?: { media_type: "image/jpeg"; data: string }[] }) =>
    call<{ items: CaptureItem[] }>("POST", "/capture", body),
  saveCards: (items: CaptureItem[]) => call<{ added: number }>("POST", "/cards", { items }),
  review: (limit = 20) => call<{ cards: Card[]; due: number }>("GET", `/review?limit=${limit}`),
  grade: (id: number, grade: 0 | 1 | 2 | 3) => call<{ due: number }>("POST", `/review/${id}`, { grade }),
};
