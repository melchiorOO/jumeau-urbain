import Link from "next/link";
import { Camera, Truck, Landmark, ChevronRight } from "lucide-react";
import { EnTete } from "@/composants/EnTete";
import { PiedDePage } from "@/composants/PiedDePage";

const roles = [
  {
    href: "/signaler",
    icone: Camera,
    titre: "Habitant",
    texte: "Signaler un problème dans la rue : une photo, deux ou trois mots, c'est envoyé.",
    detail: "Accès libre, sans compte",
  },
  {
    href: "/agent",
    icone: Truck,
    titre: "Agent municipal",
    texte: "Ma tournée du jour, les incidents autour de moi, « Toujours là ? » en passant.",
    detail: "Code agent requis",
  },
  {
    href: "/mairie",
    icone: Landmark,
    titre: "Mairie",
    texte: "Le jumeau numérique de la ville : état des rues, décisions du jour, de la semaine et de l'année.",
    detail: "Code mairie requis",
  },
];

export default function Accueil() {
  return (
    <>
      <EnTete />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:py-16">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-dore">Prototype · Aix-en-Provence</p>
        <h1 className="max-w-2xl text-3xl leading-tight sm:text-4xl">
          L&apos;état des rues et des équipements, mis à jour par le terrain.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-texte-2">
          Les habitants signalent, le téléphone des agents sent les secousses, l&apos;outil propose où aller, dans quel ordre et pourquoi. L&apos;humain décide.
        </p>
        <h2 className="mt-10 mb-4 text-lg">Choisissez votre rôle</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {roles.map(({ href, icone: Icone, titre, texte, detail }) => (
            <li key={href}>
              <Link
                href={href}
                className="carte group flex h-full flex-col gap-3 p-6 transition hover:-translate-y-0.5 hover:border-marine hover:shadow-md focus-visible:border-marine"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-marine-pale text-marine">
                  <Icone aria-hidden size={24} strokeWidth={1.8} />
                </span>
                <span className="text-xl font-bold text-titre">{titre}</span>
                <span className="text-texte-2">{texte}</span>
                <span className="mt-auto flex items-center justify-between pt-2 text-sm font-semibold text-marine">
                  {detail}
                  <ChevronRight aria-hidden size={18} className="transition group-hover:translate-x-1" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-texte-2">
          Démonstration : suivez le <Link href="/demo" className="font-semibold text-marine underline-offset-4 hover:underline">scénario pas à pas</Link>.
        </p>
      </main>
      <PiedDePage />
    </>
  );
}
