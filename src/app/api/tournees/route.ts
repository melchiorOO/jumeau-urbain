// Tournées : liste et nouvelle proposition (mairie et agents).
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { listeTournees, proposer, vueTournee, DUREE_PAR_DEFAUT } from "@/serveur/tournees";
import { codesCategories } from "@/domaine/categories";

export const GET = route(async (request) => {
  const s = exiger(request, "agent");
  const toutes = (await listeTournees()).map(vueTournee);
  // Un agent ne voit que ses tournées ; la mairie voit tout.
  return ok(s.role === "agent" ? toutes.filter((t) => t.agentId === s.agentId) : toutes);
});

export const POST = route(async (request) => {
  const s = exiger(request, "agent");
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
  // Un agent ne peut proposer une tournée que pour lui-même, quel que soit le corps envoyé.
  const agentId = s.role === "agent" ? (s.agentId ?? null) : d.agentId;
  return ok(await proposer({ ...d, agentId }));
});
