// Identifiant aléatoire du navigateur (pas l'adresse IP) : sert à la règle des 24 h et au plafond de 3.
const CLE = "ju_navigateur";

export function idNavigateur(): string {
  try {
    let id = localStorage.getItem(CLE);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(CLE, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
