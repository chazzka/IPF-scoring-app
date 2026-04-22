import { db } from "@/lib/db";
import { isLoadableWeight } from "@/lib/scoring";

type Params = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const participantId = Number(id);

    if (!Number.isInteger(participantId) || participantId <= 0) {
      return Response.json({ error: "Neplatné ID závodníka." }, { status: 400 });
    }

    const body = await request.json();
    const fields: string[] = [];
    const values: unknown[] = [];

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return Response.json({ error: "Jméno je povinné." }, { status: 400 });
      fields.push("name = ?");
      values.push(name);
    }

    if (body.bodyweight !== undefined) {
      const bw = Number(body.bodyweight);
      if (!Number.isFinite(bw) || bw <= 0)
        return Response.json({ error: "Hmotnost musí být kladné číslo." }, { status: 400 });
      fields.push("bodyweight = ?");
      values.push(bw);
    }

    if (body.gender !== undefined) {
      const gender = body.gender === "F" ? "F" : "M";
      fields.push("gender = ?");
      values.push(gender);
    }

    if (body.openerWeight !== undefined) {
      const ow = Number(body.openerWeight);
      if (!Number.isFinite(ow) || ow <= 0)
        return Response.json({ error: "Nahlášená váha musí být kladné číslo." }, { status: 400 });
      if (!isLoadableWeight(ow))
        return Response.json({ error: "Na činku lze naložit jen váhy po 2.5 kg." }, { status: 400 });
      fields.push("opener_weight = ?");
      values.push(ow);
    }

    if (fields.length === 0) {
      return Response.json({ error: "Žádná pole k aktualizaci." }, { status: 400 });
    }

    values.push(participantId);
    const result = db
      .prepare(`UPDATE participants SET ${fields.join(", ")} WHERE id = ?`)
      .run(...values);

    if (result.changes === 0) {
      return Response.json({ error: "Závodník nebyl nalezen." }, { status: 404 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const participantId = Number(id);

    if (!Number.isInteger(participantId) || participantId <= 0) {
      return Response.json({ error: "Neplatné ID závodníka." }, { status: 400 });
    }

    const result = db
      .prepare("DELETE FROM participants WHERE id = ?")
      .run(participantId);

    if (result.changes === 0) {
      return Response.json({ error: "Závodník nebyl nalezen." }, { status: 404 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Neznámá chyba";
    return Response.json({ error: message }, { status: 500 });
  }
}
