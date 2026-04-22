import { db } from "@/lib/db";

export async function POST() {
  try {
    db.prepare("DELETE FROM participants").run();
    db.prepare("DELETE FROM sqlite_sequence WHERE name = 'participants'").run();
    db.prepare("UPDATE settings SET value = ? WHERE key = ?").run("WEIGHT", "scoringMode");
    db.prepare("UPDATE settings SET value = ? WHERE key = ?").run("0", "firstAttemptLocked");
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}
