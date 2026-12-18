let voice: SpeechSynthesisVoice | undefined;

function pickVoice(): SpeechSynthesisVoice | undefined {
  if (voice || typeof speechSynthesis === "undefined") return voice;
  const voices = speechSynthesis.getVoices();
  voice = voices.find((v) => v.lang === "de-CH") ?? voices.find((v) => v.lang === "de-DE") ?? voices.find((v) => v.lang.startsWith("de"));
  return voice;
}

/** Speak Standard German with the device voice. Swiss German has no system voice yet (issue #7). */
export function speak(text: string, rate = 0.95): void {
  if (typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) u.voice = v;
  u.lang = v?.lang ?? "de-DE";
  u.rate = rate;
  speechSynthesis.speak(u);
}

export const canSpeak = typeof speechSynthesis !== "undefined";
