import { useEffect, useState } from "preact/hooks";
import { api, type LessonRow } from "../api";
import type { Drill, Line } from "../../../server/schemas";
import { canSpeak, speak } from "../speech";

export function LineView({ line, speaker }: { line: Line; speaker?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div class="line" onClick={() => setOpen(!open)}>
      {speaker && <span class="speaker">{speaker}</span>}
      <div class="line-body">
        <div class="de">
          {line.de}
          {canSpeak && (
            <button class="say" aria-label="Listen" onClick={(e) => { e.stopPropagation(); speak(line.de); }}>🔊</button>
          )}
        </div>
        {line.ch && <div class="ch">{line.ch}</div>}
        {open ? <div class="en">{line.en}</div> : <div class="en hidden">tap for English</div>}
      </div>
    </div>
  );
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[.,!?;:"'«»„“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function DrillView({ drill, onAnswer }: { drill: Drill; onAnswer: (correct: boolean) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<null | { correct: boolean; given: string }>(null);

  const check = (given: string) => setResult({ correct: normalize(given) === normalize(drill.answer), given });

  return (
    <div class="stack">
      <h2 class="prompt">{drill.kind === "translate" ? `Say it in German: ${drill.prompt}` : drill.prompt}</h2>

      {drill.kind === "choice" &&
        drill.options.map((o) => (
          <button
            key={o}
            disabled={!!result}
            class={`option ${result && o === drill.answer ? "right" : ""} ${result && o === result.given && !result.correct ? "wrong" : ""}`}
            onClick={() => check(o)}
          >
            {o}
          </button>
        ))}

      {drill.kind === "order" && (
        <>
          <div class="built">{picked.join(" ") || <span class="muted">Tap the words in order</span>}</div>
          <div class="chips">
            {drill.options.map((w, i) => {
              const used = picked.filter((p) => p === w).length >= drill.options.slice(0, i + 1).filter((x) => x === w).length;
              return (
                <button key={i} class="chip" disabled={used || !!result} onClick={() => setPicked([...picked, w])}>{w}</button>
              );
            })}
          </div>
          {!result && (
            <div class="row">
              <button onClick={() => setPicked(picked.slice(0, -1))} disabled={!picked.length}>Undo</button>
              <button class="primary" onClick={() => check(picked.join(" "))} disabled={picked.length !== drill.options.length}>Check</button>
            </div>
          )}
        </>
      )}

      {drill.kind === "translate" && (
        <>
          <textarea rows={2} value={typed} disabled={!!result} onInput={(e) => setTyped(e.currentTarget.value)} placeholder="Auf Deutsch…" autoCapitalize="sentences" />
          {!result && <button class="primary" onClick={() => check(typed)} disabled={!typed.trim()}>Check</button>}
        </>
      )}

      {result && (
        <div class={`feedback ${result.correct ? "ok" : "bad"}`}>
          <b>{result.correct ? "Richtig!" : "Not quite."}</b>
          {!result.correct && <div>Answer: {drill.answer}</div>}
          {drill.explanation && <div class="muted">{drill.explanation}</div>}
          <div class="row">
            {!result.correct && drill.kind === "translate" && (
              <button onClick={() => onAnswer(true)}>Mine was right too</button>
            )}
            <button class="primary" onClick={() => onAnswer(result.correct)}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

type Step = "intro" | "scene" | "grammar" | "vocab" | "drills" | "done";

export function LessonView({ onExit }: { onExit: () => void }) {
  const [row, setRow] = useState<LessonRow | null>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>("intro");
  const [drillIndex, setDrillIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [summary, setSummary] = useState<{ added: number; advanced: boolean } | null>(null);

  useEffect(() => {
    api.lessonToday().then(setRow, (e) => setError(e.message));
  }, []);

  if (error) return <main class="center stack"><p class="error">{error}</p><button onClick={onExit}>Back</button></main>;
  if (!row) return <main class="center"><p class="muted">Writing today's lesson…</p></main>;
  const l = row.content;

  async function answer(ok: boolean) {
    const total = correct + (ok ? 1 : 0);
    setCorrect(total);
    if (drillIndex + 1 < l.drills.length) setDrillIndex(drillIndex + 1);
    else {
      const res = await api.completeLesson(row!.id, total / l.drills.length);
      setSummary(res);
      setStep("done");
    }
  }

  const next: Record<Step, Step> = { intro: "scene", scene: "grammar", grammar: "vocab", vocab: "drills", drills: "done", done: "done" };

  return (
    <main class="stack">
      <header class="top">
        <button class="link" onClick={onExit}>← Home</button>
        <span class="muted small">{row.unit?.level} · {row.track}</span>
      </header>

      {step === "intro" && (
        <>
          <h1>{l.title}</h1>
          <p>{l.intro}</p>
          {row.completed_at && <p class="muted">Done today already. You can go through it again.</p>}
        </>
      )}
      {step === "scene" && (
        <>
          <h2>Scene</h2>
          {l.scene.map((line, i) => <LineView key={i} line={line} speaker={line.speaker} />)}
        </>
      )}
      {step === "grammar" && (
        <>
          <h2>{l.grammar.point}</h2>
          <p>{l.grammar.explanation}</p>
          {l.grammar.examples.map((line, i) => <LineView key={i} line={line} />)}
        </>
      )}
      {step === "vocab" && (
        <>
          <h2>Words for today</h2>
          {l.vocab.map((line, i) => <LineView key={i} line={line} />)}
        </>
      )}
      {step === "drills" && (
        <>
          <p class="muted small">Drill {drillIndex + 1} of {l.drills.length}</p>
          <DrillView key={drillIndex} drill={l.drills[drillIndex]} onAnswer={answer} />
        </>
      )}
      {step === "done" && (
        <>
          <h1>Fertig!</h1>
          <p>{correct} of {l.drills.length} right.</p>
          {summary && <p>{summary.added} new cards in your deck.{summary.advanced ? " Next unit unlocked." : " Same unit again tomorrow, with a new scene."}</p>}
          <button class="primary" onClick={onExit}>Home</button>
        </>
      )}

      {step !== "drills" && step !== "done" && (
        <button class="primary" onClick={() => setStep(next[step])}>{step === "vocab" ? "Start drills" : "Next"}</button>
      )}
    </main>
  );
}
