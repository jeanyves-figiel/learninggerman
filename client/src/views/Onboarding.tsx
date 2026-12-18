import { useState } from "preact/hooks";
import { api, type Profile } from "../api";

const TRACKS = [
  { id: "gym", label: "Gym", hint: "Your split, lifts, how often you train" },
  { id: "climbing", label: "Climbing", hint: "Bouldering or rope, your grade, your hall or crag" },
  { id: "games", label: "Games", hint: "Console, the games you know best, co-op or solo" },
  { id: "social", label: "Instagram", hint: "What you watch and post: reels, memes, stories" },
  { id: "dating", label: "Dating", hint: "Chats and dates: what you want to be able to say" },
] as const;

type TrackId = (typeof TRACKS)[number]["id"];

export function Onboarding({ profile, onDone }: { profile: Profile | null; onDone: () => void }) {
  const [p, setP] = useState<Profile>(
    profile ?? {
      name: "",
      city: "Zürich",
      dialect: true,
      tracks: TRACKS.map((t) => t.id),
      gym: "",
      climbing: "",
      games: "",
      social: "",
      dating: "",
      goals: "",
    },
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggle = (id: TrackId) =>
    setP({ ...p, tracks: p.tracks.includes(id) ? p.tracks.filter((t) => t !== id) : [...p.tracks, id] });

  async function save(e: Event) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.saveProfile(p);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <main>
      <form onSubmit={save} class="stack">
        <h1>{profile ? "Your profile" : "Tell me about your life"}</h1>
        <p class="muted">Every lesson, card and scene is written from these answers. You can change them any time.</p>
        <label>Name<input value={p.name} onInput={(e) => setP({ ...p, name: e.currentTarget.value })} /></label>
        <label>City<input value={p.city} onInput={(e) => setP({ ...p, city: e.currentTarget.value })} /></label>
        <label class="check">
          <input type="checkbox" checked={p.dialect} onChange={(e) => setP({ ...p, dialect: e.currentTarget.checked })} />
          Show Züritüütsch beside Standard German
        </label>
        <h2>Your worlds</h2>
        {TRACKS.map((t) => (
          <fieldset key={t.id} class={p.tracks.includes(t.id) ? "track on" : "track"}>
            <label class="check">
              <input type="checkbox" checked={p.tracks.includes(t.id)} onChange={() => toggle(t.id)} />
              {t.label}
            </label>
            {p.tracks.includes(t.id) && (
              <textarea
                rows={2}
                placeholder={t.hint}
                value={p[t.id]}
                onInput={(e) => setP({ ...p, [t.id]: e.currentTarget.value })}
              />
            )}
          </fieldset>
        ))}
        <label>Goals<textarea rows={2} placeholder="What do you want to be able to do in German?" value={p.goals} onInput={(e) => setP({ ...p, goals: e.currentTarget.value })} /></label>
        <button class="primary" type="submit" disabled={saving || p.tracks.length === 0}>
          {saving ? "Saving…" : profile ? "Save" : "Continue to the placement test"}
        </button>
        {error && <p class="error">{error}</p>}
      </form>
    </main>
  );
}
