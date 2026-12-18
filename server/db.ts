import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type Db = DatabaseSync;

const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS kv (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   );
   CREATE TABLE IF NOT EXISTS cards (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     de TEXT NOT NULL,
     ch TEXT NOT NULL DEFAULT '',
     en TEXT NOT NULL,
     track TEXT NOT NULL,
     source TEXT NOT NULL,
     note TEXT NOT NULL DEFAULT '',
     created_at INTEGER NOT NULL,
     due_at INTEGER NOT NULL,
     interval_days REAL NOT NULL DEFAULT 0,
     ease REAL NOT NULL DEFAULT 2.5,
     reps INTEGER NOT NULL DEFAULT 0,
     lapses INTEGER NOT NULL DEFAULT 0,
     UNIQUE (de)
   );
   CREATE INDEX IF NOT EXISTS cards_due ON cards (due_at);
   CREATE TABLE IF NOT EXISTS reviews (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     card_id INTEGER NOT NULL REFERENCES cards (id) ON DELETE CASCADE,
     grade INTEGER NOT NULL,
     reviewed_at INTEGER NOT NULL
   );
   CREATE TABLE IF NOT EXISTS lessons (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     day TEXT NOT NULL UNIQUE,
     unit_id TEXT NOT NULL,
     track TEXT NOT NULL,
     content TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     completed_at INTEGER,
     score REAL
   );`,
];

export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec("CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)");
  const row = db.prepare("SELECT version FROM schema_version").get() as { version: number } | undefined;
  let version = row?.version ?? 0;
  if (!row) db.prepare("INSERT INTO schema_version (version) VALUES (0)").run();
  for (; version < MIGRATIONS.length; version++) {
    db.exec(MIGRATIONS[version]);
    db.prepare("UPDATE schema_version SET version = ?").run(version + 1);
  }
  return db;
}

export function getKv<T>(db: Db, key: string): T | undefined {
  const row = db.prepare("SELECT value FROM kv WHERE key = ?").get(key) as { value: string } | undefined;
  return row ? (JSON.parse(row.value) as T) : undefined;
}

export function setKv(db: Db, key: string, value: unknown): void {
  db.prepare(
    "INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
  ).run(key, JSON.stringify(value));
}
