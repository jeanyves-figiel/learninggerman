import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import {
  CaptureResultSchema,
  LessonSchema,
  type CaptureResult,
  type Lesson,
  type Line,
  type Profile,
  type Track,
} from "./schemas.js";
import type { Unit } from "./syllabus.js";

export const MODEL = "claude-opus-5-5";

export type LessonInput = {
  profile: Profile;
  unit: Unit;
  track: Track;
  weakLines: Line[];
};

export type ImageInput = { media_type: "image/jpeg" | "image/png" | "image/webp"; data: string };
export type CaptureInput = { profile: Profile; text?: string; images?: ImageInput[] };

export interface Tutor {
  readonly demo: boolean;
  lesson(input: LessonInput): Promise<Lesson>;
  capture(input: CaptureInput): Promise<CaptureResult>;
}

export class TutorError extends Error {}

const TRACK_WORLDS: Record<Track, string> = {
  gym: "strength training at the gym: sets, reps, machines, spotting, sharing equipment, recovery",
  climbing: "bouldering and rope climbing in a hall or on rock: holds, beta, rope commands, partner check",
  games: "video games on PlayStation or Xbox: quests, menus, voice chat, co-op, streamers",
  social: "Instagram: reels, stories, captions, comments, memes and slang",
  dating: "chatting on a gay dating app and meeting up: openers, small talk, flirting, plans for a date",
};

const STYLE_RULES = `Spelling and register:
- "de" is Swiss Standard German as written in Zürich: always "ss", never "ß". Prefer Swiss words where locals use them (Velo, parkieren, grillieren, Trottoir, Znüni, merci, Grüezi, Natel only if it fits).
- "ch" is how a Zürich local would say the same thing in Züritüütsch, spelled the way people text it (for example: hüt, nöd, chunsch, gsi, öppis, chli, gäll, Chuchichäschtli). Keep the meaning identical. If dialect is off, "ch" is an empty string.
- "en" is natural English.
- Adult, friendly, direct tone. Flirting is fine; no explicit sexual content.`;

function profileBlock(p: Profile): string {
  const details = (["gym", "climbing", "games", "social", "dating"] as const)
    .filter((t) => p[t])
    .map((t) => `- ${t}: ${p[t]}`)
    .join("\n");
  return [
    `Learner lives in ${p.city || "Zürich"}. Explanations in English. Dialect layer: ${p.dialect ? "on" : "off"}.`,
    details ? `What the learner told us about their life:\n${details}` : "",
    p.goals ? `Goals: ${p.goals}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildLessonRequest(input: LessonInput) {
  const { profile, unit, track, weakLines } = input;
  const system = `You write one daily German lesson for a single adult learner. The lesson takes about ten minutes and is set inside the learner's own life, so the German is something they will use this week.

${STYLE_RULES}

Lesson rules:
- Level ${unit.level}. Grammar focus: ${unit.grammar}. Can-do goal: ${unit.canDo}.
- Scene world: ${TRACK_WORLDS[track]}.
- Keep sentences at the target level, with at most a few words above it, and use the grammar focus several times in the scene.
- Drills test the grammar focus and the vocab. For "choice", "answer" must equal one option exactly. For "order", "options" are the answer's words shuffled. For "translate", "options" is empty and "prompt" gives the English sentence.`;
  const weak = weakLines.length
    ? `\nRecycle some of these lines the learner keeps missing:\n${weakLines.map((l) => `- ${l.de} (${l.en})`).join("\n")}`
    : "";
  const user = `${profileBlock(profile)}${weak}\n\nWrite today's lesson.`;
  return { system, user };
}

export function buildCaptureRequest(input: CaptureInput) {
  const system = `You turn what a German learner saw in their daily life (a pasted text or a screenshot from a chat, a reel, a game or a gym) into flashcards.

${STYLE_RULES}

Capture rules:
- Pick up to 8 sentences or chunks worth learning. Skip filler.
- If a line is in Swiss German dialect, put a cleaned-up version in "ch" and its Swiss Standard German equivalent in "de".
- Fix typos in "de" so it is correct German; keep chat slang when it is common, and explain it in "note".
- Never copy personal data about other people: replace names, usernames, phone numbers, addresses and ages with neutral placeholders, and ignore faces and photos.
- "track" is the best fit among gym, climbing, games, social, dating.
- If there is no German worth learning, return an empty list.`;
  return { system, user: `${profileBlock(input.profile)}\n\nMake cards from this capture.${input.text ? `\n\n<capture>\n${input.text}\n</capture>` : ""}` };
}

type Content = Anthropic.Beta.Messages.BetaContentBlockParam;

export class ClaudeTutor implements Tutor {
  readonly demo = false;
  constructor(private client: Anthropic = new Anthropic()) {}

  private async parse<S extends z.ZodType>(
    schema: S,
    system: string,
    content: Content[],
    effort: "low" | "medium" | "high",
  ): Promise<z.infer<S>> {
    const response = await this.client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content }],
      output_config: { effort, format: betaZodOutputFormat(schema) },
    });
    if (response.stop_reason === "refusal") throw new TutorError("The tutor declined this request.");
    if (response.stop_reason === "max_tokens") throw new TutorError("The tutor's answer was cut off. Try again.");
    if (response.parsed_output == null) throw new TutorError("The tutor returned an unreadable answer. Try again.");
    return response.parsed_output as z.infer<S>;
  }

  async lesson(input: LessonInput): Promise<Lesson> {
    const { system, user } = buildLessonRequest(input);
    return this.parse(LessonSchema, system, [{ type: "text", text: user }], "medium");
  }

  async capture(input: CaptureInput): Promise<CaptureResult> {
    const { system, user } = buildCaptureRequest(input);
    const content: Content[] = [
      ...(input.images ?? []).map(
        (img): Content => ({ type: "image", source: { type: "base64", media_type: img.media_type, data: img.data } }),
      ),
      { type: "text", text: user },
    ];
    return this.parse(CaptureResultSchema, system, content, "low");
  }
}
