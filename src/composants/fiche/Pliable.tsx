// Titre cliquable : le texte est replié et se déplie dessous. Élément natif, donc clavier et lecteur d'écran compris.
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export function Pliable({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <details className="group border-t border-bordure">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <h3 className="text-lg">{titre}</h3>
        <ChevronDown aria-hidden size={20} className="shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="space-y-2 pb-4">{children}</div>
    </details>
  );
}
