import { useState } from "preact/hooks";
import { api } from "../api";

export function Login({ onDone }: { onDone: () => void }) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  async function submit(e: Event) {
    e.preventDefault();
    try {
      await api.login(passcode);
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <main class="center">
      <form onSubmit={submit} class="stack">
        <h1>Deutsch</h1>
        <input type="password" placeholder="Passcode" value={passcode} onInput={(e) => setPasscode(e.currentTarget.value)} autoFocus />
        <button class="primary" type="submit">Enter</button>
        {error && <p class="error">{error}</p>}
      </form>
    </main>
  );
}
