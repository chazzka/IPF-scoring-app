import { markAttemptResult } from "@/lib/tournament";

type Params = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const participantId = Number(id);
    const body = await request.json();
    const success = Boolean(body.success);

    if (!Number.isInteger(participantId) || participantId <= 0) {
      return Response.json({ error: "Neplatné ID závodníka." }, { status: 400 });
    }

    markAttemptResult(participantId, success);
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 400 });
  }
}
