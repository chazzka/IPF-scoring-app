import { declareWeight } from "@/lib/tournament";
import { isLoadableWeight } from "@/lib/scoring";

type Params = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const participantId = Number(id);
    const body = await request.json();
    const weight = Number(body.weight);

    if (!Number.isInteger(participantId) || participantId <= 0) {
      return Response.json({ error: "Neplatné ID závodníka." }, { status: 400 });
    }
    if (!Number.isFinite(weight) || weight <= 0) {
      return Response.json({ error: "Váha musí být kladné číslo." }, { status: 400 });
    }
    if (!isLoadableWeight(weight)) {
      return Response.json({ error: "Na činku lze naložit jen váhy po 2.5 kg." }, { status: 400 });
    }

    declareWeight(participantId, weight);
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 400 });
  }
}
