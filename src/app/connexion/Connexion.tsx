"use client";
// Une seule connexion pour la ville : le code mène à l'espace agent ou à l'espace mairie.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { appeler } from "@/client/api";
import { FormulaireCode, type RoleVille } from "@/composants/FormulaireCode";

const ESPACES = { mairie: ["/mairie", "Ouvrir l'espace mairie"], agent: ["/agent", "Ouvrir l'espace agent"] } as const;

export function Connexion() {
  const router = useRouter();
  const [ouverts, setOuverts] = useState<RoleVille[]>([]);

  // Session déjà ouverte, ou accès sans code en local : on propose d'entrer sans ressaisir.
  useEffect(() => {
    appeler<{ role: RoleVille } | null>("/api/session")
      .then((s) => setOuverts(!s ? [] : s.role === "mairie" ? ["mairie", "agent"] : ["agent"]))
      .catch(() => undefined);
  }, []);

  return (
    <FormulaireCode titre="Agents et mairie" onSession={(s) => { router.push(ESPACES[s.role][0]); return null; }}>
      {ouverts.length > 0 && (
        <div className="space-y-2 border-t border-bordure pt-4">
          <p className="text-texte-2">Accès déjà ouvert sur cet appareil :</p>
          {ouverts.map((r) => <Link key={r} href={ESPACES[r][0]} className="bouton-secondaire w-full">{ESPACES[r][1]}</Link>)}
        </div>
      )}
      <Link href="/" className="block py-2 text-center text-marine underline-offset-4 hover:underline">Vous êtes habitant ? Signaler un problème</Link>
    </FormulaireCode>
  );
}
