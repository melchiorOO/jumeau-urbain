import { z } from "zod";
import { corpsValide, erreur, ipDe, limiter, ok, route } from "@/serveur/api";
import { creerJeton, DUREE_S, enteteCookie, roleDuCode, sessionDeRequete } from "@/serveur/session";

export const GET = route(async (request) => {
  const s = sessionDeRequete(request);
  return ok(s ? { role: s.role } : null);
});

export const POST = route(async (request) => {
  limiter(`code:${ipDe(request)}`, 10, 60_000);
  const { code } = await corpsValide(request, z.object({ code: z.string().min(1).max(40) }));
  const role = roleDuCode(code);
  if (!role) return erreur(401, "Code incorrect.");
  const { jeton } = creerJeton(role);
  return ok({ role }, { headers: { "Set-Cookie": enteteCookie(request, jeton, DUREE_S) } });
});

export const DELETE = route(async (request) => ok(null, { headers: { "Set-Cookie": enteteCookie(request, "", 0) } }));
