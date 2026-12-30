// Tournées : liste et nouvelle proposition (mairie et agents).
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { listeTournees, proposer, vueTournee, DUREE_PAR_DEFAUT } from "@/serveur/tournees";
import { codesCategories } from "@/domaine/categories";

export const GET = route(async (request) => {
  exiger(request, "agent");
  return ok((await listeTournees()).map(vueTournee));
});

export const POST = route(async (request) => {
  exiger(request, "agent");
  const d = await corpsValide(
    request,
    z.object({
      agentId: z.string().max(80).nullable().default(null),
      equipe: z.string().min(1).max(40).default("Équipe 1"),
      heureDebut: z.string().regex(/^\d{2}:\d{2}$/).default("08:00"),
      dureeMin: z.number().int().min(30).max(720).default(DUREE_PAR_DEFAUT),
      categories: z.array(z.enum(codesCategories)).nullable().default(null),
      depot: z.tuple([z.number(), z.number()]).nullable().default(null),
    }),
  );
  return ok(await proposer(d));
});
