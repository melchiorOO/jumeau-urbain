// Fichiers de la ville active pour la carte (agents et mairie). Le fichier ville vient du disque, validé.
import { erreur, exiger, ok, route } from "@/serveur/api";
import { ville } from "@/serveur/ville";

const autorises = ["troncons", "equipements", "arrets", "contour", "obstacles", "infos", "organismes"] as const;

export const GET = route(async (request, { params }) => {
  const { fichier } = await params;
  // Le contour de la commune est public (carte de l'habitant) ; le reste demande une session.
  if (fichier !== "contour") exiger(request, "agent");
  if (!(autorises as readonly string[]).includes(fichier)) return erreur(404, "Fichier inconnu.");
  const v = await ville();
  const cle = fichier as (typeof autorises)[number];
  if (cle === "infos") return ok({ ...v.ville, nbTroncons: v.troncons.features.length });
  const donnees = cle === "organismes" ? v.organismes : v[cle];
  return new Response(JSON.stringify(donnees), { headers: { "Content-Type": "application/json", "Cache-Control": "private, max-age=300" } });
});
