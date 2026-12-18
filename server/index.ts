import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { ClaudeTutor, type Tutor } from "./ai.js";
import { createApp } from "./app.js";
import { openDb } from "./db.js";
import { DemoTutor } from "./demo.js";

const production = process.env.NODE_ENV === "production";
const passcode = process.env.APP_PASSCODE || undefined;
if (production && (!passcode || !process.env.SESSION_SECRET)) {
  throw new Error("APP_PASSCODE and SESSION_SECRET must be set in production.");
}

const tutor: Tutor = process.env.ANTHROPIC_API_KEY ? new ClaudeTutor() : new DemoTutor();
const db = openDb(process.env.DB_PATH ?? "./data/app.db");

const root = new Hono();
root.route("/", createApp({ db, tutor, passcode, sessionSecret: process.env.SESSION_SECRET, secureCookies: production }));

if (production) {
  root.use("/*", serveStatic({ root: "./dist/client" }));
  root.get("/*", serveStatic({ path: "./dist/client/index.html" }));
}

const port = Number(process.env.PORT ?? 8080);
serve({ fetch: root.fetch, port, hostname: "0.0.0.0" }, () => {
  console.log(`API on :${port} (${tutor.demo ? "demo tutor, no API key" : "Claude tutor"})`);
});
