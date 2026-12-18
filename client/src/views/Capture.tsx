import { useState } from "preact/hooks";
import { api, type CaptureItem } from "../api";
import { LineView } from "./Lesson";

/** Shrink a screenshot to at most 1600 px on its long side and return base64 JPEG. */
async function toJpeg(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
}

export function Capture({ onExit }: { onExit: () => void }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [items, setItems] = useState<CaptureItem[] | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function extract() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const images = await Promise.all(files.slice(0, 3).map(async (f) => ({ media_type: "image/jpeg" as const, data: await toJpeg(f) })));
      const res = await api.capture({ text: text.trim() || undefined, images: images.length ? images : undefined });
      setItems(res.items);
      setKeep(res.items.map(() => true));
      if (!res.items.length) setMessage("No German worth a card in that one.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const chosen = items!.filter((_, i) => keep[i]);
    setBusy(true);
    try {
      const res = await api.saveCards(chosen);
      setMessage(`${res.added} new card${res.added === 1 ? "" : "s"} added.`);
      setItems(null);
      setText("");
      setFiles([]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main class="stack">
      <header class="top">
        <button class="link" onClick={onExit}>← Home</button>
        <span class="muted small">Capture</span>
      </header>

      {!items ? (
        <>
          <h1>What did you see?</h1>
          <p class="muted">Paste a caption, a chat line or a quest text, or add screenshots. Names and photos of other people are never stored.</p>
          <textarea rows={4} value={text} onInput={(e) => setText(e.currentTarget.value)} placeholder="Paste German here…" />
          <label class="file">
            <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.currentTarget.files ?? []))} />
            {files.length ? `${files.length} screenshot${files.length > 1 ? "s" : ""} selected` : "Add screenshots"}
          </label>
          <button class="primary" disabled={busy || (!text.trim() && !files.length)} onClick={extract}>
            {busy ? "Reading…" : "Make cards"}
          </button>
        </>
      ) : (
        <>
          <h2>Keep which ones?</h2>
          {items.map((it, i) => (
            <div class={keep[i] ? "pick on" : "pick"} key={i}>
              <input type="checkbox" checked={keep[i]} onChange={() => setKeep(keep.map((k, j) => (j === i ? !k : k)))} />
              <div>
                <LineView line={it} />
                {it.note && <div class="muted small">{it.note}</div>}
                <div class="tag">{it.track}</div>
              </div>
            </div>
          ))}
          <div class="row">
            <button onClick={() => setItems(null)}>Back</button>
            <button class="primary" disabled={busy || !keep.some(Boolean)} onClick={save}>Save {keep.filter(Boolean).length}</button>
          </div>
        </>
      )}
      {message && <p class="ok-text">{message}</p>}
      {error && <p class="error">{error}</p>}
    </main>
  );
}
