import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Smartphone, Monitor } from "lucide-react";
import { PageInfo } from "@/composants/PageInfo";
import { Reinitialiser } from "./Reinitialiser";

export const metadata: Metadata = { title: "Démo pas à pas" };

type Ecran = "telephone" | "ordinateur";
const etapes: { role: string; ecran: Ecran; texte: string; lien: string; libelle: string }[] = [
  { role: "Mairie", ecran: "ordinateur", texte: "« Ce matin » : quoi réparer d'abord, dans quel ordre, et pourquoi.", lien: "/mairie", libelle: "Ouvrir la liste du matin" },
  { role: "Mairie", ecran: "ordinateur", texte: "« Essayer avec un exemple inventé » : un tableau de demandes en vrac. Le site regroupe les doublons et montre ce que le tri change. Ajouter.", lien: "/mairie#demandes", libelle: "Importer des demandes" },
  { role: "Mairie", ecran: "ordinateur", texte: "La liste du matin est recalculée : les dangers d'abord, puis ce qui est sur le chemin.", lien: "/mairie#matin", libelle: "Revoir la liste" },
  { role: "Habitant", ecran: "telephone", texte: "Photo d'un trou, « ça fait trois semaines », glisser pour signaler, puis « Oui ». Il rejoint la même liste.", lien: "/signaler", libelle: "Signaler" },
  { role: "Mairie", ecran: "ordinateur", texte: "On répartit entre les agents : ceux qui ne travaillent pas sont écartés. On valide tout.", lien: "/mairie#tournees", libelle: "Ouvrir les tournées" },
  { role: "Agent", ecran: "telephone", texte: "« Start My Shift », puis la tournée est sur son téléphone, avec un brief avant le départ.", lien: "/agent", libelle: "Ouvrir l'espace agent" },
  { role: "Agent", ecran: "telephone", texte: "« Réparer (photo) » : photo, commentaire, glisser pour terminer. L'incident rejoint l'historique.", lien: "/agent", libelle: "Ouvrir l'espace agent" },
  { role: "Habitant", ecran: "telephone", texte: "La page de suivi montre la prise en charge puis la réparation. Le lien est donné à la fin du signalement.", lien: "/signaler", libelle: "Signaler pour obtenir un suivi" },
  { role: "Mairie", ecran: "ordinateur", texte: "« À refaire » : une rue rebouchée quatre fois. Réparer encore, ou refaire ? La mairie décide.", lien: "/mairie#refaire", libelle: "Voir les rues à refaire" },
  { role: "Mairie", ecran: "ordinateur", texte: "« Preuves » : le même calcul sur de vraies demandes d'habitants de Paris, avec ses limites.", lien: "/mairie#preuves", libelle: "Voir les preuves" },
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
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-marine text-lg font-bold text-white chiffres">{i + 1}</span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-bold text-titre">
                  {e.role}
                  <span className="etiquette bg-fond-2 font-semibold text-texte-2"><Ecran aria-hidden size={13} /> {e.ecran === "telephone" ? "téléphone" : "ordinateur"}</span>
                </p>
                <p className="text-texte-2">{e.texte}</p>
                <Link href={e.lien} className="mt-1 inline-flex items-center gap-1 text-sm">{e.libelle} <ArrowUpRight aria-hidden size={15} /></Link>
              </div>
            </li>
          );
        })}
      </ol>
    </PageInfo>
  );
}
