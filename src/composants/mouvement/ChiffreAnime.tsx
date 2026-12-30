// Nombre dont seuls les chiffres qui changent remontent en rebondissant (transitions.dev, number pop-in).
// La clé de chaque chiffre dépend de sa place depuis la droite et de sa valeur : un chiffre inchangé ne bouge pas.
export function ChiffreAnime({ valeur, className }: { valeur: number | string; className?: string }) {
  const texte = String(valeur);
  const n = texte.length;
  return (
    <span className={`chiffres inline-flex ${className ?? ""}`} aria-label={texte}>
      {Array.from(texte).map((c, i) => (
        <span key={`${n - i}-${c}`} aria-hidden className="chiffre-entre" style={{ animationDelay: `${(n - 1 - i) * 40}ms` }}>
          {c === " " ? "\u00a0" : c}
        </span>
      ))}
    </span>
  );
}
