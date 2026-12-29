// Tirage aléatoire reproductible : même graine, mêmes résultats (démo et simulateur).
export function generateur(graine: number) {
  let a = graine >>> 0;
  const suivant = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    nombre: suivant,
    entier: (min: number, max: number) => min + Math.floor(suivant() * (max - min + 1)),
    choix: <T>(liste: readonly T[]) => liste[Math.floor(suivant() * liste.length)],
    pondere: <T>(options: readonly (readonly [T, number])[]) => {
      const total = options.reduce((s, [, p]) => s + p, 0);
      let x = suivant() * total;
      for (const [v, p] of options) if ((x -= p) <= 0) return v;
      return options[options.length - 1][0];
    },
    /** Loi de Poisson (petites moyennes) pour les arrivées d'incidents. */
    poisson: (moyenne: number) => {
      const l = Math.exp(-moyenne);
      let k = 0, p = 1;
      do { k++; p *= suivant(); } while (p > l);
      return k - 1;
    },
  };
}
export type Generateur = ReturnType<typeof generateur>;
