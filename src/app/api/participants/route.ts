import { createParticipant } from "@/lib/tournament";
import { isLoadableWeight } from "@/lib/scoring";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const bodyweight = Number(body.bodyweight);
    const openerWeight = Number(body.openerWeight);
    const gender = body.gender === "F" ? "F" : "M";

    if (!name) {
      return Response.json({ error: "Jméno je povinné." }, { status: 400 });
    }
    if (!Number.isFinite(bodyweight) || bodyweight <= 0) {
      return Response.json({ error: "Hmotnost musí být kladné číslo." }, { status: 400 });
    }
    if (!Number.isFinite(openerWeight) || openerWeight <= 0) {
      return Response.json({ error: "Nahlášená váha musí být kladné číslo." }, { status: 400 });
    }
    if (!isLoadableWeight(openerWeight)) {
      return Response.json({ error: "Na činku lze naložit jen váhy po 2.5 kg." }, { status: 400 });
    }

    createParticipant({ name, bodyweight, openerWeight, gender });
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}
