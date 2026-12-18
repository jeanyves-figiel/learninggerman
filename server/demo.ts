import type { CaptureInput, LessonInput, Tutor } from "./ai.js";
import { STARTER } from "./data/starter.js";
import type { CaptureResult, Drill, Lesson, Line } from "./schemas.js";

/** Deterministic pseudo-shuffle so demo lessons are stable for a given seed. */
function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Offline tutor used when no ANTHROPIC_API_KEY is set. It builds lessons from the
 * starter deck so the app can be developed and tested without API calls.
 */
export class DemoTutor implements Tutor {
  readonly demo = true;

  async lesson({ unit, track, profile }: LessonInput): Promise<Lesson> {
    const seed = [...unit.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const lines: Line[] = shuffle(
      STARTER.filter(([t]) => t === track).map(([, de, ch, en]) => ({ de, ch: profile.dialect ? ch : "", en })),
      seed,
    ).slice(0, 8);
    const meanings = lines.map((l) => l.en);
    const drills: Drill[] = [
      ...lines.slice(0, 4).map((l, i) => ({
        kind: "choice" as const,
        prompt: `What does "${l.de}" mean?`,
        options: shuffle([l.en, ...meanings.filter((m) => m !== l.en).slice(i, i + 2)], seed + i),
        answer: l.en,
        explanation: l.ch ? `In Zürich you will hear: ${l.ch}` : "",
      })),
      ...lines.slice(4, 6).map((l, i) => ({
        kind: "order" as const,
        prompt: `Put the words in order: ${l.en}`,
        options: shuffle(l.de.split(" "), seed + 10 + i),
        answer: l.de,
        explanation: "",
      })),
      ...lines.slice(6, 8).map((l) => ({
        kind: "translate" as const,
        prompt: l.en,
        options: [],
        answer: l.de,
        explanation: "",
      })),
    ];
    return {
      title: `${unit.canDo} (demo)`,
      intro: "Demo lesson built from the starter deck. Add an Anthropic API key to get lessons written for you.",
      scene: lines.map((l, i) => ({ ...l, speaker: i % 2 ? "B" : "A" })),
      grammar: { point: unit.grammar, explanation: "Generated explanations appear here once the tutor is connected.", examples: lines.slice(0, 2) },
      vocab: lines,
      drills,
    };
  }

  async capture({ text }: CaptureInput): Promise<CaptureResult> {
    const sentences = (text ?? "")
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 1)
      .slice(0, 8);
    return {
      items: sentences.map((de) => ({ de, ch: "", en: "(demo mode: no translation)", track: "social", note: "" })),
    };
  }
}
