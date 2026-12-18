import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../server/app";
import { openDb } from "../server/db";
import { DemoTutor } from "../server/demo";
import { QUESTIONS } from "../server/placement";

let clock = Date.parse("2027-01-10T08:00:00Z");
const json = (body: unknown) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

function setup(extra: Partial<Parameters<typeof createApp>[0]> = {}) {
  clock = Date.parse("2027-01-10T08:00:00Z");
  return createApp({ db: openDb(":memory:"), tutor: new DemoTutor(), now: () => clock, newCardsPerDay: 5, ...extra });
}

async function onboard(app: ReturnType<typeof setup>) {
  const res = await app.request("/api/profile", { ...json({ tracks: ["gym", "climbing"], dialect: true }), method: "PUT" });
  return res.json() as Promise<{ added: number }>;
}

describe("api", () => {
  let app: ReturnType<typeof setup>;
  beforeEach(() => {
    app = setup();
  });

  it("seeds starter cards for the chosen tracks only", async () => {
    expect((await onboard(app)).added).toBe(60);
    const again = await app.request("/api/profile", { ...json({ tracks: ["gym"] }), method: "PUT" });
    expect(((await again.json()) as { added: number }).added).toBe(0);
  });

  it("places the learner and moves the syllabus", async () => {
    await onboard(app);
    const answers = Object.fromEntries(QUESTIONS.filter((q) => q.level === "A1" || q.level === "A2").map((q) => [q.id, q.answer]));
    const res = await app.request("/api/placement", json({ answers }));
    const body = (await res.json()) as { achieved: string; startsAt: { level: string } };
    expect(body.achieved).toBe("A2");
    expect(body.startsAt.level).toBe("B1");
    const state = (await (await app.request("/api/state")).json()) as { level: string; placed: boolean };
    expect(state).toMatchObject({ level: "B1", placed: true });
  });

  it("caps new cards per day and schedules reviews", async () => {
    await onboard(app);
    const q1 = (await (await app.request("/api/review?limit=20")).json()) as { cards: { id: number }[]; due: number };
    expect(q1.cards).toHaveLength(5);
    expect(q1.due).toBe(5);
    for (const card of q1.cards) await app.request(`/api/review/${card.id}`, json({ grade: 2 }));
    const q2 = (await (await app.request("/api/review")).json()) as { cards: unknown[]; due: number };
    expect(q2.cards).toHaveLength(0);
    clock += 86_400_000; // next day: five learned cards due plus five new ones
    const q3 = (await (await app.request("/api/review?limit=20")).json()) as { cards: unknown[] };
    expect(q3.cards).toHaveLength(10);
    const state = (await (await app.request("/api/state")).json()) as { streak: number };
    expect(state.streak).toBe(1);
  });

  it("generates one lesson per day and turns it into cards when completed", async () => {
    await onboard(app);
    const first = (await (await app.request("/api/lesson/today")).json()) as { id: number; content: { drills: unknown[] } };
    const second = (await (await app.request("/api/lesson/today")).json()) as { id: number };
    expect(second.id).toBe(first.id);
    expect(first.content.drills.length).toBeGreaterThan(0);
    const done = (await (await app.request(`/api/lesson/${first.id}/complete`, json({ score: 0.9 }))).json()) as {
      advanced: boolean;
    };
    expect(done.advanced).toBe(true);
    const repeat = (await (await app.request(`/api/lesson/${first.id}/complete`, json({ score: 0.9 }))).json()) as {
      advanced: boolean;
    };
    expect(repeat.advanced).toBe(false);
  });

  it("captures text and saves chosen items as cards", async () => {
    await onboard(app);
    const cap = (await (await app.request("/api/capture", json({ text: "Hesch Luscht? Ich bi grad im Gym." }))).json()) as {
      items: { de: string }[];
    };
    expect(cap.items).toHaveLength(2);
    const saved = (await (await app.request("/api/cards", json({ items: cap.items }))).json()) as { added: number };
    expect(saved.added).toBe(2);
    const bad = await app.request("/api/capture", json({ text: " " }));
    expect(bad.status).toBe(400);
  });

  it("requires the passcode when one is set", async () => {
    const locked = setup({ passcode: "klettern", sessionSecret: "s" });
    expect((await locked.request("/api/state")).status).toBe(401);
    expect((await locked.request("/api/health")).status).toBe(200);
    expect((await locked.request("/api/login", json({ passcode: "nope" }))).status).toBe(401);
    const ok = await locked.request("/api/login", json({ passcode: "klettern" }));
    const cookie = ok.headers.get("set-cookie")!.split(";")[0];
    expect((await locked.request("/api/state", { headers: { cookie } })).status).toBe(200);
  });
});
