// Agent : la dernière tournée validée.
import { exiger, ok, route } from "@/serveur/api";
import { tourneeDuJour } from "@/serveur/tournees";

export const GET = route(async (request) => {
  exiger(request, "agent");
  const t = await tourneeDuJour(new URL(request.url).searchParams.get("equipe") ?? undefined);
  return ok(t ? { id: t.id, equipe: t.equipe, creeLe: t.creeLe, actuelle: t.actuelle, depot: (t.entree as { depot: [number, number] }).depot } : null);
});
