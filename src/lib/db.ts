import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "tournament.sqlite");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS participants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  bodyweight REAL NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('M', 'F')),
  opener_weight REAL NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  current_weight REAL,
  attempt1_weight REAL,
  attempt1_result TEXT CHECK (attempt1_result IN ('GOOD', 'NO_LIFT')),
  attempt2_weight REAL,
  attempt2_result TEXT CHECK (attempt2_result IN ('GOOD', 'NO_LIFT')),
  attempt3_weight REAL,
  attempt3_result TEXT CHECK (attempt3_result IN ('GOOD', 'NO_LIFT')),
  declared2_at TEXT,
  declared3_at TEXT,
  last_attempt_at TEXT,
  changes_first_attempt INTEGER NOT NULL DEFAULT 0,
  changes_third_attempt INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
`);

const insertSetting = db.prepare(
  "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
);

insertSetting.run("scoringMode", "WEIGHT");
insertSetting.run("firstAttemptLocked", "0");

export { db };

export function replaceDatabase(newDbBuffer: Buffer): void {
  // Write uploaded file to temp path
  const tmpPath = `${dbPath}.incoming`;
  fs.writeFileSync(tmpPath, newDbBuffer);

  const src = new Database(tmpPath, { readonly: true });
  try {
    db.transaction(() => {
      // Copy settings
      db.prepare("DELETE FROM settings").run();
      for (const row of src.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[]) {
        db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(row.key, row.value);
      }

      // Copy participants — drop and re-insert
      db.prepare("DELETE FROM participants").run();
      const cols = [
        "id", "name", "bodyweight", "gender", "opener_weight", "attempt_number",
        "current_weight", "attempt1_weight", "attempt1_result",
        "attempt2_weight", "attempt2_result", "attempt3_weight", "attempt3_result",
        "declared2_at", "declared3_at", "last_attempt_at",
        "changes_first_attempt", "changes_third_attempt", "created_at",
      ];
      const placeholders = cols.map(() => "?").join(", ");
      const insert = db.prepare(`INSERT INTO participants (${cols.join(", ")}) VALUES (${placeholders})`);
      for (const row of src.prepare(`SELECT ${cols.join(", ")} FROM participants`).all() as Record<string, unknown>[]) {
        insert.run(cols.map((c) => row[c]));
      }
    })();
  } finally {
    src.close();
    try { fs.unlinkSync(tmpPath); } catch { /* ignore */ }
  }
}
