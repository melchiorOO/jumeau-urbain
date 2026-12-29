import Link from "next/link";
import { MENTION_PIED } from "@/config/produit";

export function PiedDePage() {
  return (
    <footer className="mt-auto border-t border-bordure bg-fond-2 px-4 py-6 text-sm text-texte-2">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p>{MENTION_PIED}</p>
        <nav aria-label="Informations" className="flex flex-wrap gap-4">
          <Link className="underline-offset-4 hover:underline" href="/sources">Sources et licences</Link>
          <Link className="underline-offset-4 hover:underline" href="/confidentialite">Confidentialité</Link>
          <Link className="underline-offset-4 hover:underline" href="/et-apres">Et après ?</Link>
          <Link className="underline-offset-4 hover:underline" href="/demo">Démo</Link>
        </nav>
      </div>
    </footer>
  );
}
