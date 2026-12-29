import Link from "next/link";
import { Repeat } from "lucide-react";
import { NOM_PRODUIT, NOM_PROVISOIRE } from "@/config/produit";

/** En-tête commun. « Changer de rôle » reste accessible partout en mode démo. */
export function EnTete({ espace, compact = false }: { espace?: string; compact?: boolean }) {
  return (
    <header className={`flex items-center justify-between gap-3 border-b border-bordure bg-white px-4 ${compact ? "py-2" : "py-3"}`}>
      <Link href="/" className="flex min-w-0 items-baseline gap-2 font-bold whitespace-nowrap text-marine">
        <span className="text-lg">{NOM_PRODUIT}</span>
        {NOM_PROVISOIRE && <span className="hidden text-xs font-normal text-texte-2 sm:inline">(nom provisoire)</span>}
        {espace && <span className="hidden text-sm font-semibold text-texte-2 sm:inline">· {espace}</span>}
      </Link>
      <Link href="/" className="bouton-discret shrink-0 text-sm" aria-label="Changer de rôle">
        <Repeat aria-hidden size={18} />
        <span className="hidden sm:inline">Changer de rôle</span>
      </Link>
    </header>
  );
}
