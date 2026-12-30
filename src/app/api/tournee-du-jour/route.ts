// Agent : sa tournée validée.
import { exiger, ok, route } from "@/serveur/api";
import { tourneeDuJour, vueTournee } from "@/serveur/tournees";

export const GET = route(async (request) => {
  exiger(request, "agent");
  const t = await tourneeDuJour(new URL(request.url).searchParams.get("agent") ?? undefined);
  return ok(t ? vueTournee(t) : null);
});
