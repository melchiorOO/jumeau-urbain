import { z } from "zod";
import { corpsValide, erreur, ipDe, limiter, ok, route } from "@/serveur/api";
import { creerJeton, DUREE_S, enteteCookie, roleDuCode, sessionDeRequete } from "@/serveur/session";
import { listeAgents } from "@/serveur/agents";

export const GET = route(async (request) => {
  const s = sessionDeRequete(request);
  if (!s) return ok(null);
  // Un agent n'ouvre que sa page : on renvoie son identité pour l'afficher et viser ses données.
  let nom: string | null = null;
  if (s.role === "agent" && s.agentId) nom = (await listeAgents()).find((a) => a.id === s.agentId)?.nom ?? null;
  return ok({ role: s.role, agentId: s.agentId ?? null, nom });
});

export const POST = route(async (request) => {
  limiter(`code:${ipDe(request)}`, 10, 60_000);
  const { code } = await corpsValide(request, z.object({ code: z.string().min(1).max(40) }));
  const acces = roleDuCode(code);
  if (!acces) return erreur(401, "Code incorrect.");
  const { jeton } = creerJeton(acces);
  return ok({ role: acces.role, agentId: acces.agentId ?? null }, { headers: { "Set-Cookie": enteteCookie(request, jeton, DUREE_S) } });
});

export const DELETE = route(async (request) => ok(null, { headers: { "Set-Cookie": enteteCookie(request, "", 0) } }));
