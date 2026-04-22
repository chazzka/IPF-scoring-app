import { db } from "@/lib/db";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawName = url.searchParams.get("name")?.trim() || "backup";

    // Sanitize filename — only allow alphanumeric, dash, underscore, dot
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, "_");
    const filename = safeName.endsWith(".sqlite") || safeName.endsWith(".db")
      ? safeName
      : `${safeName}.sqlite`;

    // Use better-sqlite3 .backup() to get a consistent snapshot (flushes WAL)
    const tmpPath = path.join(os.tmpdir(), `tournament-backup-${Date.now()}.sqlite`);
    await db.backup(tmpPath);

    const buffer = fs.readFileSync(tmpPath);
    fs.unlinkSync(tmpPath);

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}
