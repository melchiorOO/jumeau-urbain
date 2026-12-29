import Link from "next/link";
import { NOM_PRODUIT, NOM_PROVISOIRE } from "@/config/produit";

/** En-tête commun. Chaque interface a son propre lien : pas de bouton pour changer de rôle. */
export function EnTete({ espace, compact = false, lien = "/" }: { espace?: string; compact?: boolean; lien?: string }) {
  return (
    <header className={`flex items-center justify-between gap-3 border-b border-bordure bg-white px-4 ${compact ? "py-2" : "py-3"}`}>
      <Link href={lien} className="flex min-w-0 items-baseline gap-2 font-bold whitespace-nowrap text-marine">
        <span className="text-lg">{NOM_PRODUIT}</span>
        {NOM_PROVISOIRE && <span className="hidden text-xs font-normal text-texte-2 sm:inline">(nom provisoire)</span>}
        {espace && <span className="hidden text-sm font-semibold text-texte-2 sm:inline">· {espace}</span>}
      </Link>
    </header>
  );
}
