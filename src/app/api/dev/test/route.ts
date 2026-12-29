// /dev : un seul appel à l'IA choisie, avec une image dessinée (aucune personne, aucune plaque).
import { z } from "zod";
import { corpsValide, limiter, ok, route } from "@/serveur/api";
import { exigerLocal } from "@/serveur/dev";
import { analyserPhoto } from "@/ia/analyse";
import { modeIa } from "@/serveur/etat-ia";

const schemaTest = z.object({ image: z.string().regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/).max(400_000) });

export const POST = route(async (request) => {
  exigerLocal(request);
  limiter("dev-test", 5, 60_000);
  const { image } = await corpsValide(request, schemaTest);
  const debut = Date.now();
  // Image de synthèse dessinée par la page : rien à flouter, l'envoi est donc permis.
  const r = await analyserPhoto({ photoBase64: image.split(",")[1], mime: "image/jpeg", texte: "Test de connexion depuis la page /dev.", exempleId: null, floutageOk: true });
  return ok({ mode: modeIa(), dureeMs: Date.now() - debut, resultat: { fournisseur: r.fournisseur, simulee: r.simulee, categorie: r.categorie, description: r.description, confiance: r.confiance, erreur: r.erreur ?? null } });
});
