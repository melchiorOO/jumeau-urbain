// Fiche incident (agents, mairie) et actions : prendre en charge, réparé, corriger, transmettre.
import { z } from "zod";
import { corpsValide, exiger, ok, route } from "@/serveur/api";
import { changerStatut, confirmerCapteur, corrigerIncident } from "@/serveur/incidents";
import { ficheIncident } from "@/serveur/fiche-incident";
import { vueAgent } from "@/serveur/vues";
import { codesCategories } from "@/domaine/categories";

export const GET = route(async (request, { params }) => {
  exiger(request, "agent");
  const { id } = await params;
  return ok(await ficheIncident(id));
});

const schemaAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prendre") }),
  z.object({ action: z.literal("repare"), photoId: z.string().uuid().nullable().default(null), commentaire: z.string().trim().max(300).default("") }),
  z.object({ action: z.literal("corriger"), categorie: z.enum(codesCategories).optional(), gravite: z.number().int().min(1).max(5).optional() }),
  z.object({ action: z.literal("transmettre") }),
  z.object({ action: z.literal("rejeter"), raison: z.string().max(200) }),
  z.object({ action: z.literal("rouvrir") }),
  z.object({ action: z.literal("confirmer_capteur") }),
]);

export const PATCH = route(async (request, { params }) => {
  const s = exiger(request, "agent");
  const auteur = s.role === "mairie" ? "mairie" : "agent";
  const { id } = await params;
  const a = await corpsValide(request, schemaAction);
  let inc;
  switch (a.action) {
    case "prendre":
      inc = await changerStatut(id, "pris_en_charge", auteur);
      break;
    case "repare":
      // Photo demandée ; sans photo, l'incident passe en « peut-être réparé » (à confirmer par un autre passage).
      inc = await changerStatut(id, a.photoId ? "resolu" : "peut_etre_repare", auteur, { photoReparationId: a.photoId ?? undefined, ...(a.commentaire && { commentaire: a.commentaire }) });
      break;
    case "corriger":
      inc = await corrigerIncident(id, { categorie: a.categorie, gravite: a.gravite }, auteur);
      break;
    case "transmettre":
      inc = await changerStatut(id, "transmis", auteur, { note: "Transmission simulée : aucun message réel n'est envoyé." });
      break;
    case "rejeter":
      inc = await changerStatut(id, "rejete", auteur, { raison: a.raison });
      break;
    case "rouvrir":
      inc = await changerStatut(id, "nouveau", auteur);
      break;
    case "confirmer_capteur":
      inc = await confirmerCapteur(id, auteur);
      break;
  }
  return ok(vueAgent(inc));
});
