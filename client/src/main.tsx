import { render } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import { ApiError, api, type AppState } from "./api";
import { Capture } from "./views/Capture";
import { Home } from "./views/Home";
import { LessonView } from "./views/Lesson";
import { Login } from "./views/Login";
import { Onboarding } from "./views/Onboarding";
import { Placement } from "./views/Placement";
import { Review } from "./views/Review";
import { go, readRoute, type Route } from "./router";
import "./styles.css";


function App() {
  const [route, setRoute] = useState<Route>(readRoute());
  const [state, setState] = useState<AppState | null>(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setState(await api.state());
      setLocked(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setLocked(true);
      else setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute());
      refresh();
    };
    addEventListener("hashchange", onHash);
    refresh();
    return () => removeEventListener("hashchange", onHash);
  }, [refresh]);

  if (locked) return <Login onDone={refresh} />;
  if (error && !state) return <main class="center"><p class="error">{error}</p></main>;
  if (!state) return <main class="center"><p class="muted">Lädt…</p></main>;
  if (!state.profile || route === "profile") return <Onboarding profile={state.profile} onDone={() => { go(state.placed ? "home" : "placement"); refresh(); }} />;
  if (!state.placed || route === "placement") return <Placement onDone={() => { go("home"); refresh(); }} />;

  switch (route) {
    case "lesson":
      return <LessonView onExit={() => go("home")} />;
    case "review":
      return <Review gym={false} onExit={() => go("home")} />;
    case "gym":
      return <Review gym onExit={() => go("home")} />;
    case "capture":
      return <Capture onExit={() => go("home")} />;
    default:
      return <Home state={state} />;
  }
}

render(<App />, document.getElementById("app")!);
