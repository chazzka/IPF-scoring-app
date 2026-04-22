import { getTournamentState } from "@/lib/tournament";

function esc(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
    return `"${text.replaceAll("\"", "\"\"")}"`;
  }
  return text;
}

export async function GET() {
  const state = getTournamentState();
  const rows: string[] = [];
  rows.push(
    [
      "rank",
      "name",
      "gender",
      "bodyweight",
      "bestLift",
      "score",
      "attempt1Weight",
      "attempt1Result",
      "attempt2Weight",
      "attempt2Result",
      "attempt3Weight",
      "attempt3Result",
    ].join(","),
  );

  for (const entry of state.ranking) {
    const p = state.participants.find((item) => item.id === entry.participantId);
    if (!p) continue;
    rows.push(
      [
        esc(entry.rank),
        esc(entry.name),
        esc(entry.gender),
        esc(entry.bodyweight),
        esc(entry.bestLift),
        esc(entry.score.toFixed(2)),
        esc(p.attempt1_weight),
        esc(p.attempt1_result),
        esc(p.attempt2_weight),
        esc(p.attempt2_result),
        esc(p.attempt3_weight),
        esc(p.attempt3_result),
      ].join(","),
    );
  }

  return new Response(rows.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="benchpress-results-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
