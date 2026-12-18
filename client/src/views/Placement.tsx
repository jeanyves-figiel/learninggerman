import { useEffect, useState } from "preact/hooks";
import { api, type Unit } from "../api";

type Q = { id: string; level: string; prompt: string; options: string[] };

export function Placement({ onDone }: { onDone: () => void }) {
  const [questions, setQuestions] = useState<Q[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ achieved: string | null; startsAt: Unit } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.placement().then((r) => setQuestions(r.questions), (e) => setError(e.message));
  }, []);

  async function choose(option: number) {
    const q = questions[index];
    const next = { ...answers, [q.id]: option };
    setAnswers(next);
    if (index + 1 < questions.length) setIndex(index + 1);
    else {
      try {
        setResult(await api.submitPlacement(next));
      } catch (e) {
        setError((e as Error).message);
      }
    }
  }

  if (error) return <main class="center"><p class="error">{error}</p></main>;
  if (result)
    return (
      <main class="center stack">
        <h1>{result.achieved ? `You passed ${result.achieved}` : "Let's build the base"}</h1>
        <p>Your course starts at {result.startsAt.level}: {result.startsAt.grammar}.</p>
        <button class="primary" onClick={onDone}>Let's go</button>
      </main>
    );
  const q = questions[index];
  if (!q) return <main class="center"><p class="muted">Lädt…</p></main>;
  return (
    <main class="stack">
      <p class="muted small">Placement · question {index + 1} of {questions.length}</p>
      <h2 class="prompt">{q.prompt}</h2>
      {q.options.map((o, i) => (
        <button key={o} class="option" onClick={() => choose(i)}>{o}</button>
      ))}
      <button class="link" onClick={() => choose(-1)}>I don't know</button>
    </main>
  );
}
