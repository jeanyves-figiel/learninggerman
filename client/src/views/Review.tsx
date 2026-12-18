import { useEffect, useRef, useState } from "preact/hooks";
import { api, type Card } from "../api";
import { canSpeak, speak } from "../speech";

const SET_SIZE = 5;
const RESTS = [60, 90, 120, 180];

function RestTimer({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [seconds]);
  useEffect(() => {
    if (left === 0 && "vibrate" in navigator) navigator.vibrate?.(300);
  }, [left]);
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div class="rest">
      <p class="muted">Satz fertig. Pause.</p>
      <div class="timer">{mm}:{ss}</div>
      <button class="primary big" onClick={onDone}>{left === 0 ? "Next set" : "I'm ready"}</button>
    </div>
  );
}

export function Review({ gym, onExit }: { gym: boolean; onExit: () => void }) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const [resting, setResting] = useState(false);
  const [rest, setRest] = useState(90);
  const [error, setError] = useState("");
  const busy = useRef(false);

  async function load() {
    try {
      const r = await api.review(gym ? 25 : 20);
      setCards(r.cards);
      setIndex(0);
      setShown(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const card = cards?.[index];

  useEffect(() => {
    if (card && gym && !resting) speak(card.de);
  }, [card?.id, resting]);

  async function grade(g: 0 | 1 | 2 | 3) {
    if (!card || busy.current) return;
    busy.current = true;
    try {
      await api.grade(card.id, g);
      const count = done + 1;
      setDone(count);
      setShown(false);
      const list = g === 0 ? [...cards!, card] : cards!; // failed cards come back at the end of this session
      setCards(list);
      if (index + 1 >= list.length) await load();
      else setIndex(index + 1);
      if (gym && count % SET_SIZE === 0) setResting(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
    }
  }

  if (error) return <main class="center stack"><p class="error">{error}</p><button onClick={onExit}>Back</button></main>;
  if (!cards) return <main class="center"><p class="muted">Lädt…</p></main>;

  return (
    <main class={gym ? "stack gym" : "stack"}>
      <header class="top">
        <button class="link" onClick={onExit}>← Home</button>
        <span class="muted small">{gym ? `Set ${Math.floor(done / SET_SIZE) + 1} · ` : ""}{done} done</span>
      </header>

      {gym && (
        <div class="rests">
          Rest:
          {RESTS.map((s) => (
            <button key={s} class={s === rest ? "chip on" : "chip"} onClick={() => setRest(s)}>{s}s</button>
          ))}
        </div>
      )}

      {resting ? (
        <RestTimer seconds={rest} onDone={() => setResting(false)} />
      ) : !card ? (
        <div class="center stack">
          <h1>Alles erledigt.</h1>
          <p class="muted">Nothing due right now. Capture something new or come back later.</p>
          <button class="primary" onClick={onExit}>Home</button>
        </div>
      ) : (
        <>
          <div class="card" onClick={() => setShown(true)}>
            <div class="de big-text">
              {card.de}
              {canSpeak && (
                <button class="say" aria-label="Listen" onClick={(e) => { e.stopPropagation(); speak(card.de); }}>🔊</button>
              )}
            </div>
            {shown ? (
              <>
                {card.ch && <div class="ch">{card.ch}</div>}
                <div class="en">{card.en}</div>
                {card.note && <div class="muted small">{card.note}</div>}
              </>
            ) : (
              <div class="muted">Tap to reveal</div>
            )}
            <div class="tag">{card.track}</div>
          </div>
          {shown && (
            <div class={gym ? "grades big" : "grades"}>
              <button class="again" onClick={() => grade(0)}>Again</button>
              <button onClick={() => grade(1)}>Hard</button>
              <button class="good" onClick={() => grade(2)}>Good</button>
              <button onClick={() => grade(3)}>Easy</button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
