import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie } from "hono/cookie";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { TutorError, type Tutor } from "./ai.js";
import { STARTER } from "./data/starter.js";
import { getKv, setKv, type Db } from "./db.js";
import { publicQuestions, scorePlacement } from "./placement.js";
import { CaptureItemSchema, LessonSchema, ProfileSchema, type Card, type Level, type Profile } from "./schemas.js";
import { schedule, type Grade } from "./srs.js";
import { UNITS, startUnitIndex, trackForDay } from "./syllabus.js";

export type AppDeps = {
  db: Db;
  tutor: Tutor;
  now?: () => number;
  timeZone?: string;
  passcode?: string;
  sessionSecret?: string;
  secureCookies?: boolean;
  newCardsPerDay?: number;
};

const COOKIE = "lg_session";

export function localDay(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function createApp(deps: AppDeps) {
  const { db, tutor } = deps;
  const now = deps.now ?? Date.now;
  const timeZone = deps.timeZone ?? "Europe/Zurich";
  const newCap = deps.newCardsPerDay ?? 15;
  const today = () => localDay(now(), timeZone);
  const sessionToken = deps.passcode
    ? createHmac("sha256", deps.sessionSecret || deps.passcode).update(`lg:${deps.passcode}`).digest("hex")
    : "";

  const app = new Hono().basePath("/api");

  app.onError((err, c) => {
    if (err instanceof TutorError) return c.json({ error: err.message }, 502);
    if (err instanceof z.ZodError) return c.json({ error: "Invalid request", issues: err.issues }, 400);
    console.error(err);
    return c.json({ error: "Something went wrong." }, 500);
  });

  app.get("/health", (c) => c.json({ ok: true }));

  app.post("/login", async (c) => {
    if (!deps.passcode) return c.json({ ok: true });
    const { passcode } = z.object({ passcode: z.string() }).parse(await c.req.json());
    if (!safeEqual(passcode, deps.passcode)) return c.json({ error: "Wrong passcode." }, 401);
    setCookie(c, COOKIE, sessionToken, {
      httpOnly: true,
      secure: deps.secureCookies ?? false,
      sameSite: "Lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
    return c.json({ ok: true });
  });

  app.use("*", async (c, next) => {
    if (deps.passcode && !safeEqual(getCookie(c, COOKIE) ?? "", sessionToken)) {
      return c.json({ error: "Login required." }, 401);
    }
    await next();
  });

  // ---- helpers -------------------------------------------------------------

  const profile = () => getKv<Profile>(db, "profile");
  const unitIndex = () => getKv<number>(db, "unitIndex") ?? 0;
  const newSeenToday = () => getKv<number>(db, `newSeen:${today()}`) ?? 0;

  const insertCard = db.prepare(
    `INSERT OR IGNORE INTO cards (de, ch, en, track, source, note, created_at, due_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  function addCards(items: { de: string; ch: string; en: string; track: string; note?: string }[], source: string): number {
    let added = 0;
    const t = now();
    for (const it of items) {
      const res = insertCard.run(it.de.trim(), it.ch.trim(), it.en.trim(), it.track, source, it.note ?? "", t, t);
      added += Number(res.changes);
    }
    return added;
  }

  function queue(limit: number): Card[] {
    const t = now();
    const learned = db
      .prepare("SELECT * FROM cards WHERE (reps > 0 OR lapses > 0) AND due_at <= ? ORDER BY due_at LIMIT ?")
      .all(t, limit) as Card[];
    const room = Math.min(limit - learned.length, Math.max(0, newCap - newSeenToday()));
    const fresh = room > 0
      ? (db
          .prepare(
            `SELECT * FROM cards WHERE reps = 0 AND lapses = 0
             ORDER BY CASE source WHEN 'starter' THEN 1 ELSE 0 END, id LIMIT ?`,
          )
          .all(room) as Card[])
      : [];
    return [...learned, ...fresh];
  }

  function dueCount(): number {
    const t = now();
    const learned = (db.prepare("SELECT COUNT(*) n FROM cards WHERE (reps > 0 OR lapses > 0) AND due_at <= ?").get(t) as { n: number }).n;
    const fresh = (db.prepare("SELECT COUNT(*) n FROM cards WHERE reps = 0 AND lapses = 0").get() as { n: number }).n;
    return learned + Math.min(fresh, Math.max(0, newCap - newSeenToday()));
  }

  function streak(): number {
    const since = now() - 400 * 86_400_000;
    const days = new Set<string>();
    for (const r of db.prepare("SELECT reviewed_at FROM reviews WHERE reviewed_at >= ?").all(since) as { reviewed_at: number }[]) {
      days.add(localDay(r.reviewed_at, timeZone));
    }
    for (const r of db.prepare("SELECT completed_at FROM lessons WHERE completed_at >= ?").all(since) as { completed_at: number }[]) {
      days.add(localDay(r.completed_at, timeZone));
    }
    let n = 0;
    let t = now();
    if (!days.has(localDay(t, timeZone))) t -= 86_400_000; // today not done yet keeps yesterday's streak
    while (days.has(localDay(t, timeZone))) {
      n++;
      t -= 86_400_000;
    }
    return n;
  }

  // ---- state and profile ----------------------------------------------------

  app.get("/state", (c) => {
    const p = profile();
    const placement = getKv<{ achieved: Level | null }>(db, "placement");
    const unit = UNITS[Math.min(unitIndex(), UNITS.length - 1)];
    const totals = db.prepare("SELECT COUNT(*) n FROM cards").get() as { n: number };
    const recent = db.prepare("SELECT reviewed_at FROM reviews WHERE reviewed_at >= ?").all(now() - 2 * 86_400_000) as {
      reviewed_at: number;
    }[];
    const reviewedToday = recent.filter((r) => localDay(r.reviewed_at, timeZone) === today()).length;
    const lesson = db.prepare("SELECT completed_at FROM lessons WHERE day = ?").get(today()) as
      | { completed_at: number | null }
      | undefined;
    return c.json({
      demo: tutor.demo,
      profile: p ?? null,
      placed: !!placement,
      level: unit.level,
      unit,
      unitNumber: unitIndex() + 1,
      unitCount: UNITS.length,
      due: dueCount(),
      cards: totals.n,
      reviewedToday,
      lessonDone: !!lesson?.completed_at,
      streak: streak(),
    });
  });

  app.put("/profile", async (c) => {
    const p = ProfileSchema.parse(await c.req.json());
    const first = !profile();
    setKv(db, "profile", p);
    let added = 0;
    if (first) {
      added = addCards(
        STARTER.filter(([t]) => p.tracks.includes(t)).map(([track, de, ch, en]) => ({ track, de, ch, en })),
        "starter",
      );
    }
    return c.json({ ok: true, added });
  });

  // ---- placement ------------------------------------------------------------

  app.get("/placement", (c) => c.json({ questions: publicQuestions() }));

  app.post("/placement", async (c) => {
    const { answers } = z.object({ answers: z.record(z.string(), z.number().int()) }).parse(await c.req.json());
    const result = scorePlacement(answers);
    setKv(db, "placement", { ...result, at: now() });
    setKv(db, "unitIndex", startUnitIndex(result.achieved));
    return c.json({ ...result, startsAt: UNITS[startUnitIndex(result.achieved)] });
  });

  // ---- daily lesson ---------------------------------------------------------

  app.get("/lesson/today", async (c) => {
    const p = profile();
    if (!p) return c.json({ error: "Set up your profile first." }, 409);
    const day = today();
    const existing = db.prepare("SELECT * FROM lessons WHERE day = ?").get(day) as
      | { id: number; unit_id: string; track: string; content: string; completed_at: number | null; score: number | null }
      | undefined;
    if (existing) {
      return c.json({ ...existing, content: JSON.parse(existing.content), unit: UNITS.find((u) => u.id === existing.unit_id) });
    }
    const unit = UNITS[Math.min(unitIndex(), UNITS.length - 1)];
    const track = trackForDay(p.tracks, day);
    const weakLines = db
      .prepare("SELECT de, ch, en FROM cards WHERE lapses > 0 ORDER BY lapses DESC, due_at LIMIT 5")
      .all() as { de: string; ch: string; en: string }[];
    const content = LessonSchema.parse(await tutor.lesson({ profile: p, unit, track, weakLines }));
    const res = db
      .prepare("INSERT OR IGNORE INTO lessons (day, unit_id, track, content, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(day, unit.id, track, JSON.stringify(content), now());
    const row = db.prepare("SELECT id FROM lessons WHERE day = ?").get(day) as { id: number };
    return c.json({ id: row.id, day, unit_id: unit.id, track, content, completed_at: null, score: null, unit, created: res.changes > 0 });
  });

  app.post("/lesson/:id/complete", async (c) => {
    const id = Number(c.req.param("id"));
    const { score } = z.object({ score: z.number().min(0).max(1) }).parse(await c.req.json());
    const row = db.prepare("SELECT * FROM lessons WHERE id = ?").get(id) as
      | { id: number; track: string; content: string; completed_at: number | null }
      | undefined;
    if (!row) return c.json({ error: "Lesson not found." }, 404);
    if (row.completed_at) return c.json({ ok: true, added: 0, advanced: false });
    const content = LessonSchema.parse(JSON.parse(row.content));
    db.prepare("UPDATE lessons SET completed_at = ?, score = ? WHERE id = ?").run(now(), score, id);
    const added = addCards([...content.vocab, ...content.scene].map((l) => ({ ...l, track: row.track })), "lesson");
    const advanced = score >= 0.7 && unitIndex() < UNITS.length - 1;
    if (advanced) setKv(db, "unitIndex", unitIndex() + 1);
    return c.json({ ok: true, added, advanced });
  });

  // ---- capture --------------------------------------------------------------

  const CaptureBody = z
    .object({
      text: z.string().max(8000).optional(),
      images: z
        .array(z.object({ media_type: z.enum(["image/jpeg", "image/png", "image/webp"]), data: z.string().max(8_000_000) }))
        .max(3)
        .optional(),
    })
    .refine((b) => (b.text?.trim() || b.images?.length), "Add some text or a screenshot.");

  app.post("/capture", bodyLimit({ maxSize: 12 * 1024 * 1024 }), async (c) => {
    const p = profile();
    if (!p) return c.json({ error: "Set up your profile first." }, 409);
    const body = CaptureBody.parse(await c.req.json());
    const result = await tutor.capture({ profile: p, text: body.text, images: body.images });
    return c.json(result);
  });

  app.post("/cards", async (c) => {
    const { items } = z.object({ items: z.array(CaptureItemSchema).max(20) }).parse(await c.req.json());
    return c.json({ added: addCards(items, "capture") });
  });

  // ---- review ---------------------------------------------------------------

  app.get("/review", (c) => {
    const limit = Math.min(50, Math.max(1, Number(c.req.query("limit") ?? 20)));
    return c.json({ cards: queue(limit), due: dueCount() });
  });

  app.post("/review/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const { grade } = z.object({ grade: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]) }).parse(await c.req.json());
    const card = db.prepare("SELECT * FROM cards WHERE id = ?").get(id) as Card | undefined;
    if (!card) return c.json({ error: "Card not found." }, 404);
    if (card.reps === 0 && card.lapses === 0) setKv(db, `newSeen:${today()}`, newSeenToday() + 1);
    const next = schedule(card, grade as Grade, now());
    db.prepare("UPDATE cards SET interval_days = ?, ease = ?, reps = ?, lapses = ?, due_at = ? WHERE id = ?").run(
      next.interval_days,
      next.ease,
      next.reps,
      next.lapses,
      next.due_at,
      id,
    );
    db.prepare("INSERT INTO reviews (card_id, grade, reviewed_at) VALUES (?, ?, ?)").run(id, grade, now());
    return c.json({ ok: true, due_at: next.due_at, due: dueCount() });
  });

  return app;
}
