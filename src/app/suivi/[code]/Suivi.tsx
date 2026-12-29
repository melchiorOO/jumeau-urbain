"use client";
// Suivi habitant : étapes et messages. Les notifications apparaissent ici (aucun message réel n'est envoyé).
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { appeler } from "@/client/api";

interface DonneesSuivi {
  etape: number;
  libelle: string;
  type: string | null;
  envoyeLe: string;
  notifications: { date: string; texte: string }[];
}

const etapes = ["Enregistré", "Intervention prévue ou transmis", "Pris en charge", "Réparé"];

export function Suivi({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [d, setD] = useState<DonneesSuivi | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    const charger = () =>
      appeler<DonneesSuivi>(`/api/suivi/${code}`)
        .then((x) => actif && setD(x))
        .catch((e) => actif && setErreur(e.message));
    charger();
    const t = setInterval(charger, 5000);
    return () => {
      actif = false;
      clearInterval(t);
    };
  }, [code]);

  return (
    <main className="mx-auto w-full max-w-lg flex-1 space-y-5 px-4 py-6 text-lg">
      <h1 className="text-2xl">Suivi de mon signalement</h1>
      <p className="text-base text-texte-2">Code : <strong className="tracking-wider text-texte">{code}</strong></p>
      {erreur && <p role="alert" className="text-danger">{erreur}</p>}
      {!d && !erreur && <p className="text-texte-2">Chargement…</p>}
      {d && (
        <>
          {d.type && <p>Type : {d.type}</p>}
          <ol className="space-y-3" aria-label="Étapes">
            {etapes.map((e, i) => {
              const fait = d.etape >= i + 1;
              return (
                <li key={e} className={`flex items-center gap-3 ${fait ? "font-semibold text-texte" : "text-texte-2"}`}>
                  {fait ? <CheckCircle2 aria-hidden className="text-correct" /> : <Circle aria-hidden className="text-non-observe" />}
                  <span>{i === 1 && d.etape >= 2 ? d.libelle === "Pris en charge" || d.libelle === "Réparé" ? "Intervention prévue" : d.libelle : e}</span>
                  <span className="sr-only">{fait ? "(fait)" : "(à venir)"}</span>
                </li>
              );
            })}
          </ol>
          <section aria-labelledby="t-msg" className="carte space-y-2 p-4">
            <h2 id="t-msg" className="text-lg">Messages</h2>
            {d.notifications.length === 0 ? (
              <p className="text-base text-texte-2">Pas encore de message. Cette page se met à jour toute seule.</p>
            ) : (
              <ul className="space-y-2 text-base">
                {d.notifications.map((n, i) => (
                  <li key={i}>
                    <span className="text-texte-2">{new Date(n.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} · </span>
                    {n.texte}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-texte-2">Démonstration : ces messages s&apos;affichent ici, aucun e-mail ni SMS n&apos;est envoyé.</p>
          </section>
          <Link href="/signaler" className="bouton-secondaire w-full">Signaler autre chose</Link>
        </>
      )}
    </main>
  );
}
