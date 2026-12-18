import type { AppState } from "../api";
import { go } from "../router";

export function Home({ state }: { state: AppState }) {
  const greeting = state.profile?.name ? `Hoi ${state.profile.name}!` : "Hoi!";
  return (
    <main>
      <header class="top">
        <h1>{greeting}</h1>
        <button class="link" onClick={() => go("profile")}>Profile</button>
      </header>
      {state.demo && (
        <p class="banner">Demo mode: lessons come from the starter deck until an Anthropic API key is set on the server.</p>
      )}

      <section class="stats">
        <div><b>{state.streak}</b><span>day streak</span></div>
        <div><b>{state.level}</b><span>unit {state.unitNumber}/{state.unitCount}</span></div>
        <div><b>{state.due}</b><span>cards due</span></div>
      </section>

      <button class="tile primary" onClick={() => go("lesson")}>
        <span class="tile-title">{state.lessonDone ? "Today's lesson ✓" : "Today's lesson"}</span>
        <span class="tile-sub">{state.unit.canDo}</span>
      </button>
      <div class="row">
        <button class="tile" onClick={() => go("review")}>
          <span class="tile-title">Review</span>
          <span class="tile-sub">{state.due} due</span>
        </button>
        <button class="tile" onClick={() => go("gym")}>
          <span class="tile-title">Gym mode</span>
          <span class="tile-sub">5 cards per rest</span>
        </button>
      </div>
      <button class="tile" onClick={() => go("capture")}>
        <span class="tile-title">Capture</span>
        <span class="tile-sub">Screenshot or text from Insta, chats, games</span>
      </button>

      <p class="muted small">{state.cards} cards in your deck · {state.reviewedToday} reviews today</p>
    </main>
  );
}
