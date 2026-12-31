import Link from "next/link";
import { LogIn } from "lucide-react";
import { Logo } from "@/composants/Logo";
import { NOM_PRODUIT } from "@/config/produit";

/** En-tête côté habitant : pas de choix de rôle, une seule connexion pour les agents et la mairie. */
export function EnTetePublic({ sombre = false, connexion = true }: { sombre?: boolean; connexion?: boolean }) {
  return (
    <header className={`flex items-center justify-between gap-3 min-h-15 px-4 py-2 sm:px-6 ${sombre ? "bg-[#261c52] text-creme" : "bg-creme text-texte"}`}>
      <Link href="/" className="rounded-[8px]"><Logo titre={NOM_PRODUIT} surFond={sombre ? "sombre" : undefined} className="h-8" /></Link>
      {connexion && <Link href="/connexion" aria-label="Se connecter : agents et mairie" className={`inline-flex min-h-11 items-center gap-2 rounded-[14px] px-3 text-sm font-semibold ${sombre ? "hover:bg-white/10 focus-visible:outline-creme" : "hover:bg-white/60"}`}>
        <LogIn aria-hidden size={18} /> Se connecter
      </Link>}
    </header>
  );
}
