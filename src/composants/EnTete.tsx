import Link from "next/link";
import { NOM_PRODUIT } from "@/config/produit";
import { Logo } from "./Logo";

/** En-tête commun. Chaque interface a son propre lien : pas de bouton pour changer de rôle. */
export function EnTete({ espace, compact = false, lien = "/" }: { espace?: string; compact?: boolean; lien?: string }) {
  return (
    <header className={`flex items-center justify-between gap-3 bg-marine px-4 ${compact ? "py-2" : "py-3"}`}>
      <Link href={lien} className="flex min-w-0 items-center gap-3 rounded-[8px] whitespace-nowrap text-creme focus-visible:outline-white">
        <Logo titre={NOM_PRODUIT} className="h-8" />
        {espace && <span className="border-l border-creme/30 pl-3 text-sm font-semibold">{espace}</span>}
      </Link>
    </header>
  );
}
