import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Smartphone, Monitor } from "lucide-react";
import { PageInfo } from "@/composants/PageInfo";
import { Reinitialiser } from "./Reinitialiser";

export const metadata: Metadata = { title: "Démo pas à pas" };

type Ecran = "telephone" | "ordinateur";
const etapes: { role: string; ecran: Ecran; texte: string; lien: string; libelle: string; pret: boolean }[] = [
  { role: "Mairie", ecran: "ordinateur", texte: "Le jumeau s'ouvre sur la commune : la carte, les chiffres, et les filtres « Ouverts », « À vérifier », « Tous ».", lien: "/mairie", libelle: "Ouvrir le jumeau", pret: true },
  { role: "Habitant", ecran: "telephone", texte: "Photo d'un trou, « ça fait trois semaines », glisser pour signaler, puis « Oui ».", lien: "/signaler", libelle: "Signaler", pret: true },
  { role: "Mairie", ecran: "ordinateur", texte: "Le point apparaît en quelques secondes. La fiche donne la gravité, l'organisme et l'explication de la priorité.", lien: "/mairie", libelle: "Voir la carte", pret: true },
  { role: "Habitant", ecran: "telephone", texte: "Un second signalement tout près, depuis un autre navigateur : même incident, compteur à 2, priorité recalculée.", lien: "/signaler", libelle: "Signaler à nouveau", pret: true },
  { role: "Mairie", ecran: "ordinateur", texte: "On propose une tournée à tous les agents : ceux qui ne travaillent pas sont écartés. On valide tout.", lien: "/mairie#tournees", libelle: "Ouvrir les tournées", pret: true },
  { role: "Agent", ecran: "telephone", texte: "« Start My Shift », puis la tournée est sur son téléphone, avec un brief avant le départ.", lien: "/agent", libelle: "Ouvrir l'espace agent", pret: true },
  { role: "Agent", ecran: "telephone", texte: "« Simuler un trajet » passe devant un incident : « Toujours là » ou « Plus là ». La mairie voit la réponse.", lien: "/agent", libelle: "Simuler un trajet", pret: true },
  { role: "Capteur", ecran: "telephone", texte: "On rejoue un trajet. Le ralentisseur est ignoré ; au troisième passage, « Nid-de-poule probable » apparaît.", lien: "/agent", libelle: "Pas encore construit", pret: false },
  { role: "Agent", ecran: "telephone", texte: "« Réparer (photo) » : photo, commentaire, glisser pour terminer. L'incident rejoint l'historique.", lien: "/agent", libelle: "Ouvrir l'espace agent", pret: true },
  { role: "Habitant", ecran: "telephone", texte: "La page de suivi montre la prise en charge puis la réparation. Le lien est donné à la fin du signalement.", lien: "/signaler", libelle: "Signaler pour obtenir un suivi", pret: true },
  { role: "Mairie", ecran: "ordinateur", texte: "« Qui est disponible samedi matin ? » : l'assistant (simulé) répond avec les données de la plateforme.", lien: "/mairie", libelle: "Ouvrir l'assistant", pret: true },
  { role: "Simulateur", ecran: "ordinateur", texte: "Une équipe contre deux, trois stratégies comparées.", lien: "/mairie#simulateur", libelle: "Pas encore construit", pret: false },
  { role: "Villes", ecran: "ordinateur", texte: "Import d'une deuxième ville en trois clics.", lien: "/mairie#villes", libelle: "Pas encore construit", pret: false },
];

export default function Demo() {
  return (
    <PageInfo titre="Démo pas à pas" chapeau="Le scénario complet, dans l'ordre. Ouvrez l'espace mairie sur un ordinateur et l'habitant sur un téléphone pour voir une action passer d'un rôle à l'autre.">
      <div className="carte mb-8 p-4"><Reinitialiser /></div>
      <ol className="!list-none !pl-0 relative">
        {etapes.map((e, i) => {
          const Ecran = e.ecran === "telephone" ? Smartphone : Monitor;
          return (
            <li key={i} className="!mt-0 grid grid-cols-[2.5rem_1fr] gap-x-4 border-b border-bordure py-4 last:border-0">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full text-lg font-bold chiffres ${e.pret ? "bg-marine text-white" : "bg-fond-2 text-texte-2"}`}>{i + 1}</span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-bold text-titre">
                  {e.role}
                  <span className="etiquette bg-fond-2 font-semibold text-texte-2"><Ecran aria-hidden size={13} /> {e.ecran === "telephone" ? "téléphone" : "ordinateur"}</span>
                </p>
                <p className="text-texte-2">{e.texte}</p>
                {e.pret ? (
                  <Link href={e.lien} className="mt-1 inline-flex items-center gap-1 text-sm">{e.libelle} <ArrowUpRight aria-hidden size={15} /></Link>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-[#7a3f06]">{e.libelle}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </PageInfo>
  );
}
