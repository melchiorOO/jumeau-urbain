import { redirect } from "next/navigation";

// Trois liens distincts, sans choix de rôle : l'adresse principale ouvre l'interface habitant.
// Agent : /agent · Mairie : /mairie · Liens et clé d'IA pour le développement : /dev
export default function Accueil() {
  redirect("/signaler");
}
