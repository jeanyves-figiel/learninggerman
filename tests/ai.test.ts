import { describe, expect, it } from "vitest";
import { ClaudeTutor, MODEL, TutorError, buildCaptureRequest, buildLessonRequest } from "../server/ai";
import { DemoTutor } from "../server/demo";
import { ProfileSchema } from "../server/schemas";
import { UNITS } from "../server/syllabus";

const profile = ProfileSchema.parse({ climbing: "Boulders around 6A at a hall in Zürich", dialect: true });

function fakeClient(response: object) {
  const calls: any[] = [];
  const client = { beta: { messages: { parse: async (params: unknown) => (calls.push(params), response) } } };
  return { client: client as any, calls };
}

describe("tutor requests", () => {
  it("puts level, grammar, world and profile into the lesson prompt", () => {
    const { system, user } = buildLessonRequest({ profile, unit: UNITS[10], track: "climbing", weakLines: [{ de: "Zu!", ch: "Zue!", en: "Take!" }] });
    expect(system).toContain(UNITS[10].grammar);
    expect(system).toContain("never \"ß\"");
    expect(system).toContain("bouldering");
    expect(user).toContain("6A");
    expect(user).toContain("Zu!");
  });

  it("tells capture to drop other people's personal data", () => {
    expect(buildCaptureRequest({ profile, text: "x" }).system).toContain("personal data");
  });

  it("calls the current model with structured output and server-side fallbacks", async () => {
    const lesson = await new DemoTutor().lesson({ profile, unit: UNITS[0], track: "gym", weakLines: [] });
    const { client, calls } = fakeClient({ stop_reason: "end_turn", parsed_output: lesson });
    const out = await new ClaudeTutor(client).lesson({ profile, unit: UNITS[0], track: "gym", weakLines: [] });
    expect(out.title).toBe(lesson.title);
    expect(calls[0]).toMatchObject({ model: MODEL, fallbacks: "default", betas: ["server-side-fallback-2026-07-01"] });
    expect(calls[0].output_config.format).toBeDefined();
  });

  it("sends screenshots as image blocks before the text", async () => {
    const { client, calls } = fakeClient({ stop_reason: "end_turn", parsed_output: { items: [] } });
    await new ClaudeTutor(client).capture({ profile, images: [{ media_type: "image/png", data: "AAAA" }] });
    expect(calls[0].messages[0].content[0]).toMatchObject({ type: "image", source: { type: "base64", media_type: "image/png" } });
  });

  it("turns refusals into a tutor error", async () => {
    const { client } = fakeClient({ stop_reason: "refusal", parsed_output: null });
    await expect(new ClaudeTutor(client).capture({ profile, text: "x" })).rejects.toBeInstanceOf(TutorError);
  });
});
