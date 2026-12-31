import type { Metadata } from "next";
import { PageInfo } from "@/composants/PageInfo";

export const metadata: Metadata = { title: "Et après ?" };

const pistes = [
  ["Caméra sur les véhicules", "Une caméra embarquée sur les camions de la ville, avec un floutage fait à bord avant tout envoi."],
  ["Analyse après la tournée", "Les vidéos analysées au retour au dépôt plutôt qu'en direct, pour ne rien diffuser en continu."],
  ["Photos de rue ouvertes", "Croiser avec les photos libres de Panoramax pour voir l'état d'une rue sans s'y déplacer."],
  ["Éclairage la nuit", "Mesurer la lumière pendant les tournées de nuit pour repérer les lampadaires éteints ou allumés pour rien."],
  ["Orientation des photos", "Utiliser la boussole du téléphone pour savoir dans quelle direction la photo a été prise."],
  ["Connexion directe aux logiciels", "Aujourd'hui la mairie importe un tableau. Demain, lire et écrire dans l'outil qu'elle utilise déjà."],
  ["Une intercommunalité entière", "Réunir les demandes de plusieurs communes et les confier au bon service."],
];

export default function EtApres() {
  return (
    <PageInfo titre="Et après ?" chapeau="Des pistes gardées pour plus tard. Rien de tout cela n'est construit dans le prototype.">
      <ul className="!list-none !pl-0 grid gap-3 sm:grid-cols-2">
        {pistes.map(([titre, texte]) => (
          <li key={titre} className="carte !mt-0 p-4">
            <p className="font-bold text-titre">{titre}</p>
            <p className="text-texte-2">{texte}</p>
          </li>
        ))}
      </ul>
    </PageInfo>
  );
}
