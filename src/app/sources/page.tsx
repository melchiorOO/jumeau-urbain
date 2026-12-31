import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageInfo } from "@/composants/PageInfo";
import { ville, slugVilleActive } from "@/serveur/ville";

export const metadata: Metadata = { title: "Sources et licences" };

async function Liste() {
  await connection();
  const v = await ville(await slugVilleActive());
  const { nom, sources, manques } = v.ville;
  return (
    <>
      <h2>Données ouvertes utilisées pour {nom}</h2>
      <p>Téléchargées une fois et enregistrées dans le projet : le site ne dépend pas de ces services pour fonctionner.</p>
      <div className="mt-4 overflow-x-auto rounded-[12px] border border-bordure">
        <table className="w-full text-left text-sm">
          <thead className="bg-fond-2 text-texte-2"><tr><th className="p-3">Source</th><th className="p-3">Licence</th><th className="p-3 whitespace-nowrap">Récupérée le</th></tr></thead>
          <tbody>
            {sources.map((s) => (
              <tr key={s.nom} className="border-t border-bordure align-top">
                <td className="p-3"><a href={s.url} rel="noreferrer" target="_blank">{s.nom}</a></td>
                <td className="p-3">{s.licence}</td>
                <td className="p-3 whitespace-nowrap">{new Date(s.recupere_le).toLocaleDateString("fr-FR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {manques.length > 0 && (
        <>
          <h2>Ce qui manque ou n&apos;est pas vérifié</h2>
          <ul>{manques.map((m) => <li key={m}>{m}</li>)}</ul>
        </>
      )}
    </>
  );
}

export default function Sources() {
  return (
    <PageInfo titre="Sources et licences" chapeau="D'où viennent les données du prototype, et ce qui est inventé.">
      <Suspense fallback={<p>Chargement…</p>}><Liste /></Suspense>
      <h2>Fond de carte</h2>
      <p>© les contributeurs d&apos;<a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">OpenStreetMap</a>, licence ODbL.</p>
      <h2>Rejeu de la page « Preuves »</h2>
      <p>Une semaine de demandes du jeu <a href="https://opendata.paris.fr/explore/dataset/dans-ma-rue/" rel="noreferrer" target="_blank">Dans Ma Rue</a>, Ville de Paris, licence ODbL. Le site ne garde que des totaux par arrondissement. La gravité est estimée par l&apos;équipe d&apos;après le type de problème.</p>
      <h2>Données de démonstration</h2>
      <p>Une partie des incidents est inventée pour remplir la carte. Ils portent l&apos;origine « synthétique » et sont marqués « Données de démonstration » à l&apos;écran. Ils ne comptent pas dans la mesure de fiabilité de l&apos;IA.</p>
      <h2>Logiciels</h2>
      <ul>
        <li>MediaPipe Tasks Vision et modèle BlazeFace (détection des visages sur le téléphone) : Google, licence Apache-2.0.</li>
        <li>MapLibre GL JS (carte) : licence BSD-3-Clause.</li>
        <li>Police Urbanist (The Urbanist Project Authors), modifiée pour barrer le zéro : licence SIL Open Font License.</li>
        <li>Icônes Lucide : licence ISC.</li>
      </ul>
    </PageInfo>
  );
}
