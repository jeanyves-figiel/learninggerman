import { z } from "zod";

export const TRACKS = ["gym", "climbing", "games", "social", "dating"] as const;
export type Track = (typeof TRACKS)[number];

export const LEVELS = ["A1", "A2", "B1", "B2"] as const;
export type Level = (typeof LEVELS)[number];

export const ProfileSchema = z.object({
  name: z.string().max(60).default(""),
  city: z.string().max(60).default("Zürich"),
  dialect: z.boolean().default(true),
  tracks: z.array(z.enum(TRACKS)).min(1).default([...TRACKS]),
  gym: z.string().max(400).default(""),
  climbing: z.string().max(400).default(""),
  games: z.string().max(400).default(""),
  social: z.string().max(400).default(""),
  dating: z.string().max(400).default(""),
  goals: z.string().max(400).default(""),
});
export type Profile = z.infer<typeof ProfileSchema>;

/** A German line with its Zürich German form and English meaning. */
export const LineSchema = z.object({
  de: z.string().describe("Swiss Standard German (ss, never ß)"),
  ch: z.string().describe("Zürich German (Züritüütsch) form, or empty string when dialect is off"),
  en: z.string().describe("English meaning"),
});
export type Line = z.infer<typeof LineSchema>;

export const DrillSchema = z.object({
  kind: z.enum(["choice", "order", "translate"]),
  prompt: z.string().describe("Instruction or question shown to the learner, in English"),
  options: z
    .array(z.string())
    .describe("choice: 3 or 4 options; order: the answer's words shuffled; translate: empty"),
  answer: z.string().describe("choice: the exact correct option; order and translate: the German sentence"),
  explanation: z.string().describe("One or two sentences in English shown after answering"),
});
export type Drill = z.infer<typeof DrillSchema>;

export const LessonSchema = z.object({
  title: z.string(),
  intro: z.string().describe("Two or three sentences in English: the scene and what the learner will be able to do"),
  scene: z.array(LineSchema.extend({ speaker: z.string() })).describe("A short dialogue of 6 to 10 lines set in the learner's world"),
  grammar: z.object({
    point: z.string(),
    explanation: z.string().describe("Plain English, at most 120 words"),
    examples: z.array(LineSchema),
  }),
  vocab: z.array(LineSchema).describe("8 to 12 useful words or chunks from the scene"),
  drills: z.array(DrillSchema).describe("6 to 8 drills on the grammar point and the vocab"),
});
export type Lesson = z.infer<typeof LessonSchema>;

export const CaptureItemSchema = LineSchema.extend({
  track: z.enum(TRACKS),
  note: z.string().describe("Short English note on slang, register or grammar; empty if nothing to say"),
});
export type CaptureItem = z.infer<typeof CaptureItemSchema>;

export const CaptureResultSchema = z.object({
  items: z.array(CaptureItemSchema),
});
export type CaptureResult = z.infer<typeof CaptureResultSchema>;

export type Card = {
  id: number;
  de: string;
  ch: string;
  en: string;
  track: Track;
  source: string;
  note: string;
  due_at: number;
  interval_days: number;
  ease: number;
  reps: number;
  lapses: number;
};
