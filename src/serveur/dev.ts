// Garde des routes /api/dev : seulement depuis ce PC ou le réseau local, jamais à travers le lien public.
import { ErreurApi } from "./api";
import { accesLibre } from "./session";

export function exigerLocal(request: Request) {
  if (!accesLibre(request)) throw new ErreurApi(403, "Page réservée à ce PC (pas à travers le lien téléphone).");
  // Une page d'un autre site ne doit pas pouvoir écrire la clé à votre place.
  const origine = request.headers.get("origin");
  const hote = request.headers.get("host") ?? new URL(request.url).host;
  if (request.method !== "GET" && (!origine || new URL(origine).host !== hote)) throw new ErreurApi(403, "Requête refusée : elle ne vient pas de cette page.");
}
