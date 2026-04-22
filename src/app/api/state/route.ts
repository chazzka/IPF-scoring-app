import { getTournamentState } from "@/lib/tournament";

export async function GET() {
  return Response.json(getTournamentState());
}
