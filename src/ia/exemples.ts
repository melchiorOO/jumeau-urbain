// Photos d'exemple de la démo : illustrations simples dessinées pour le projet (public/exemples/).
// En mode simulation, elles sont reconnues par leur identifiant, pas par leur contenu.
import type { ReponseIa } from "./analyse";

export const exemplesPhotos: { id: string; fichier: string; titre: string; reponse: ReponseIa }[] = [
  {
    id: "exemple-nid-de-poule",
    fichier: "/exemples/nid-de-poule.svg",
    titre: "Nid-de-poule",
    reponse: { valide: true, motif_rejet: null, categorie: "voirie", description: "Nid-de-poule sur la chaussée", gravite: 4, raison_gravite: "Trou profond sur une voie circulée : risque de chute pour un deux-roues.", confiance: 0.9 },
  },
  {
    id: "exemple-poubelle",
    fichier: "/exemples/poubelle.svg",
    titre: "Poubelle qui déborde",
    reponse: { valide: true, motif_rejet: null, categorie: "dechets", description: "Poubelle qui déborde sur le trottoir", gravite: 2, raison_gravite: "Gêne d'usage, pas de danger direct.", confiance: 0.88 },
  },
  {
    id: "exemple-tag",
    fichier: "/exemples/tag.svg",
    titre: "Tag sur un mur",
    reponse: { valide: true, motif_rejet: null, categorie: "tags", description: "Tag sur un mur", gravite: 1, raison_gravite: "Gêne visuelle.", confiance: 0.86 },
  },
  {
    id: "exemple-lampadaire",
    fichier: "/exemples/lampadaire.svg",
    titre: "Lampadaire éteint",
    reponse: { valide: true, motif_rejet: null, categorie: "eclairage", description: "Lampadaire éteint", gravite: 2, raison_gravite: "Rue moins éclairée la nuit.", confiance: 0.8 },
  },
  {
    id: "exemple-banc",
    fichier: "/exemples/banc.svg",
    titre: "Banc cassé",
    reponse: { valide: true, motif_rejet: null, categorie: "mobilier", description: "Banc public cassé", gravite: 2, raison_gravite: "Mobilier inutilisable, bord coupant possible.", confiance: 0.82 },
  },
  {
    id: "exemple-plaque",
    fichier: "/exemples/plaque.svg",
    titre: "Plaque d'égout ouverte",
    reponse: { valide: true, motif_rejet: null, categorie: "eau_reseaux", description: "Plaque d'égout ouverte sur le trottoir", gravite: 5, raison_gravite: "Trou ouvert : danger immédiat de chute.", confiance: 0.85 },
  },
  {
    id: "exemple-paysage",
    fichier: "/exemples/paysage.svg",
    titre: "Photo sans incident",
    reponse: { valide: false, motif_rejet: "Aucun incident visible sur la photo.", categorie: null, description: "Aucun incident visible", gravite: 1, raison_gravite: "Rien à signaler.", confiance: 0.7 },
  },
];
