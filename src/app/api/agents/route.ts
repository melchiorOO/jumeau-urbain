// Agents. La mairie voit tout ; un agent ne voit que les noms, pas l'emploi du temps des autres.
import { exiger, ok, route } from "@/serveur/api";
import { listeAgents } from "@/serveur/agents";

export const GET = route(async (request) => {
  const s = exiger(request, "agent");
  const noms = new URL(request.url).searchParams.has("noms");
  const agents = await listeAgents();
  return ok(s.role === "mairie" && !noms ? agents : agents.map(({ id, nom }) => ({ id, nom })));
});
