/** Badge visible côté agent et mairie : une partie des données est inventée. */
export function BadgeDemo({ className = "" }: { className?: string }) {
  return (
    <span className={`etiquette border border-corail/40 bg-corail-pale text-[#8a3418] ${className}`} title="Une partie des incidents est synthétique (origine : synthetique). Filtre par origine disponible.">
      Données de démonstration
    </span>
  );
}
