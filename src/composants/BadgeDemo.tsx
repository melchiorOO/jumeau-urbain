/** Badge visible côté agent et mairie : une partie des données est inventée. */
export function BadgeDemo({ className = "" }: { className?: string }) {
  return (
    <span className={`etiquette border border-marine/30 bg-corail-pale text-marine ${className}`} title="Une partie des incidents est synthétique (origine : synthetique). Filtre par origine disponible.">
      Données de démonstration
    </span>
  );
}
