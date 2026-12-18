export type Route = "home" | "lesson" | "review" | "gym" | "capture" | "placement" | "profile";

const ROUTES: Route[] = ["home", "lesson", "review", "gym", "capture", "placement", "profile"];

export function readRoute(): Route {
  const r = location.hash.replace(/^#\/?/, "") as Route;
  return ROUTES.includes(r) ? r : "home";
}

export function go(route: Route) {
  location.hash = `/${route}`;
}
