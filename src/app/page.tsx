import Link from "next/link";
import { Camera, Truck, Landmark, ArrowRight, MapPin, Route, ShieldCheck, Play } from "lucide-react";
import { EnTete } from "@/composants/EnTete";
import { PiedDePage } from "@/composants/PiedDePage";

/** La chaîne complète, du trottoir à la décision : c'est ce que la démo montre. */
const chaine = [
  { icone: Camera, titre: "Une photo, deux mots", texte: "L'habitant signale en trois étapes, sans compte. Les visages sont floutés sur son téléphone." },
  { icone: MapPin, titre: "Sur le jumeau, aussitôt", texte: "Type reconnu, gravité estimée, doublons regroupés. Chaque rue garde son état et son histoire." },
  { icone: Route, titre: "Une tournée proposée", texte: "Les urgences d'abord, les petits incidents sur le chemin. L'agent garde, modifie ou refait." },
  { icone: ShieldCheck, titre: "L'humain décide", texte: "Chaque priorité est expliquée en clair. La mairie accepte, modifie ou refuse." },
];

const roles = [
  { href: "/signaler", icone: Camera, titre: "Habitant", texte: "Signaler un problème dans la rue : une photo, deux ou trois mots, c'est envoyé.", acces: "Accès libre" },
  { href: "/agent", icone: Truck, titre: "Agent municipal", texte: "Ma tournée, les incidents autour de moi, « Toujours là ? » en passant.", acces: "Code agent" },
  { href: "/mairie", icone: Landmark, titre: "Mairie", texte: "L'état des rues, les décisions du jour, de la semaine et de l'année.", acces: "Code mairie" },
];

export default function Accueil() {
  return (
    <>
      <EnTete />
      <main className="flex-1">
        <section aria-labelledby="t-accueil" className="border-b border-bordure bg-gradient-to-b from-marine-pale/70 via-marine-pale/25 to-white">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-dore/50 bg-white px-3 py-1 text-sm font-semibold text-[#7a5a14]">
                <span aria-hidden className="h-2 w-2 rounded-full bg-dore" /> Prototype à Aix-en-Provence
              </p>
              <h1 id="t-accueil" className="text-[2rem] leading-[1.12] tracking-tight sm:text-5xl">
                L&apos;état de chaque rue, tenu à jour par le terrain.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-texte-2">
                Les habitants signalent, les agents confirment en passant, l&apos;outil propose où aller et dans quel ordre, avec ses raisons. La décision reste humaine.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/signaler" className="bouton-principal px-7 py-4 text-lg shadow-moyenne">
                  <Camera aria-hidden size={22} /> Signaler un problème
                </Link>
                <Link href="/demo" className="bouton-secondaire px-6 py-4">
                  <Play aria-hidden size={18} /> Voir la démo pas à pas
                </Link>
              </div>
              <p className="mt-3 text-sm text-texte-2">Accès libre pour signaler, sans compte ni application à installer.</p>
            </div>

            <ol aria-label="Du signalement à la décision" className="relative rounded-[18px] border border-bordure bg-white p-5 shadow-forte sm:p-6">
              <span aria-hidden className="absolute top-12 bottom-12 left-[2.6rem] w-px bg-gradient-to-b from-marine/40 via-marine/20 to-marine/40 sm:left-[2.85rem]" />
              {chaine.map(({ icone: Icone, titre, texte }, i) => (
                <li key={titre} className="relative flex gap-4 py-3">
                  <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-marine text-white ring-4 ring-white">
                    <Icone aria-hidden size={20} strokeWidth={1.9} />
                  </span>
                  <div>
                    <p className="font-bold text-titre"><span className="sr-only">Étape {i + 1}&nbsp;: </span>{titre}</p>
                    <p className="text-[0.95rem] text-texte-2">{texte}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="t-roles" className="mx-auto w-full max-w-6xl px-4 py-12">
          <h2 id="t-roles" className="text-xl">Choisissez votre rôle</h2>
          <p className="mt-1 text-texte-2">Un même prototype, trois rôles : une action faite dans l&apos;un se voit dans les autres.</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {roles.map(({ href, icone: Icone, titre, texte, acces }) => (
              <li key={href}>
                <Link href={href} className="carte group flex h-full items-start gap-4 p-5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-marine/40 hover:shadow-moyenne">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-marine-pale text-marine transition-colors group-hover:bg-marine group-hover:text-white">
                    <Icone aria-hidden size={24} strokeWidth={1.8} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="text-lg font-bold text-titre">{titre}</span>
                      <span className="etiquette shrink-0 bg-fond-2 text-texte-2">{acces}</span>
                    </span>
                    <span className="text-texte-2">{texte}</span>
                    <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-marine">
                      Entrer <ArrowRight aria-hidden size={16} className="transition-transform group-hover:translate-x-1" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <PiedDePage />
    </>
  );
}
