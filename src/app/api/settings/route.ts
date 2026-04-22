import { updateSettings } from "@/lib/tournament";
import { ScoringMode } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const payload: {
      scoringMode?: ScoringMode;
      firstAttemptLocked?: boolean;
    } = {};

    if (body.scoringMode === "IPF" || body.scoringMode === "WEIGHT") {
      payload.scoringMode = body.scoringMode;
    }
    if (typeof body.firstAttemptLocked === "boolean") {
      payload.firstAttemptLocked = body.firstAttemptLocked;
    }

    updateSettings(payload);
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}
