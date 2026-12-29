/** Badge visible côté agent et mairie : une partie des données est inventée. */
export function BadgeDemo({ className = "" }: { className?: string }) {
  return (
    <span className={`etiquette border border-dore bg-[#fbf6ea] text-[#6b5216] ${className}`} title="Une partie des incidents est synthétique (origine : synthetique). Filtre par origine disponible.">
      Données de démonstration
    </span>
  );
}
