"use client";
// Preuves : le rejeu de vraies demandes parisiennes, puis la fiabilité de l'IA mesurée sur le terrain.
import { useState } from "react";
import { reglagesSignalement } from "@/config/reglages";
import donnees from "@/donnees/rejeu-paris.json";
import { BilanDuRejeu } from "./BilanDuRejeu";
import { FiabiliteIa } from "./FiabiliteIa";

const jour = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const n = (x: number) => x.toLocaleString("fr-FR");
const total = (k: "demandes" | "doublons" | "kmArrivee" | "kmMiciud") => donnees.zones.reduce((s, z) => s + z[k], 0);
const part = (a: number, b: number) => Math.round((a / b) * 100);

export function PanneauPreuves() {
  const [choisi, setChoisi] = useState(15);
  const zone = donnees.zones.find((z) => z.arrondissement === choisi) ?? donnees.zones[0];
  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-8 p-4 lg:p-8">
      <div>
        <h1 className="text-2xl">Preuves</h1>
        <p className="mt-1 max-w-[60ch] text-lg">Nous avons rejoué {n(donnees.rejouees)} vraies demandes d&apos;habitants de Paris.</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Resultat valeur={`${part(total("doublons"), total("demandes"))} %`} libelle="de doublons probables" />
        <Resultat valeur={`${part(total("kmArrivee") - total("kmMiciud"), total("kmArrivee"))} %`} libelle="de trajet en moins" />
        <Resultat valeur={`${donnees.zones.filter((z) => z.kmMiciud < z.kmArrivee && (z.rangDangerMiciud ?? 0) < (z.rangDangerArrivee ?? 1)).length} sur ${donnees.zones.length}`} libelle="arrondissements améliorés" />
      </dl>
      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="t-arr" className="space-y-3">
          <label className="block"><span id="t-arr" className="text-lg font-bold">Voir un arrondissement</span>
            <select className="champ mt-2" value={choisi} onChange={(e) => setChoisi(Number(e.target.value))}>
              {donnees.zones.map((z) => <option key={z.arrondissement} value={z.arrondissement}>Paris {z.arrondissement}{z.arrondissement === 1 ? "er" : "e"}</option>)}
            </select>
          </label>
          <BilanDuRejeu bilan={zone} />
        </section>
        <section aria-labelledby="t-methode">
          <h2 id="t-methode" className="text-lg">Ce que ce calcul ne prouve pas</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>C&apos;est un calcul sur des demandes réelles, pas un essai dans une ville.</li>
            <li>La gravité est estimée par nous, d&apos;après le type de problème. Paris ne la publie pas.</li>
            <li>Un service trie déjà en partie à la main : le vrai gain sera plus petit.</li>
            <li>Doublon : même type, à moins de {reglagesSignalement.rayonDoublonM} m, la même semaine.</li>
            <li>Trajets à vol d&apos;oiseau × 1,3, par tournées de {zone.arretsParTournee} arrêts. L&apos;ordre d&apos;arrivée profite aussi des doublons regroupés et du meilleur trajet dans chaque tournée.</li>
          </ul>
          <p className="mt-3 text-sm text-texte-2">Semaine du {jour(donnees.du)} au {jour(donnees.au)}. Source : <a className="font-semibold text-marine underline" href={donnees.url} target="_blank" rel="noreferrer">{donnees.source}</a>, licence {donnees.licence}.</p>
        </section>
      </div>
      <FiabiliteIa />
    </div>
  );
}

function Resultat({ valeur, libelle }: { valeur: string; libelle: string }) {
  return <div className="flex flex-col-reverse justify-end rounded-[18px] bg-fond-2 px-4 py-3"><dt className="font-semibold">{libelle}</dt><dd className="text-4xl font-bold text-marine">{valeur}</dd></div>;
}
