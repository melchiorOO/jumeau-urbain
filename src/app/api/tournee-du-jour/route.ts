// Agent : sa tournée validée. Un agent ne voit que la sienne ; la mairie peut viser n'importe quel agent.
import { exiger, ok, route } from "@/serveur/api";
import { tourneeDuJour, vueTournee } from "@/serveur/tournees";

export const GET = route(async (request) => {
  const s = exiger(request, "agent");
  const demande = new URL(request.url).searchParams.get("agent") ?? undefined;
  const agent = s.role === "agent" ? s.agentId : demande;
  const t = await tourneeDuJour(agent);
  return ok(t ? vueTournee(t) : null);
});
