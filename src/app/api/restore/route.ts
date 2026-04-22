import { replaceDatabase } from "@/lib/db";

// Minimal SQLite magic bytes check
function isSQLite(buf: Buffer): boolean {
  return buf.length > 16 && buf.slice(0, 16).toString("utf8").startsWith("SQLite format 3");
}

export async function POST(request: Request) {
  try {
    const arrayBuffer = await request.arrayBuffer();
    const buf = Buffer.from(arrayBuffer);

    if (!isSQLite(buf)) {
      return Response.json({ error: "Soubor není platná SQLite databáze." }, { status: 400 });
    }

    replaceDatabase(buf);

    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}
