// Identifiant aléatoire du navigateur (pas l'adresse IP) : sert à la règle des 24 h et au plafond de 3.
const CLE = "ju_navigateur";

/**
 * UUID v4. `crypto.randomUUID` n'existe que sur une page sûre (https ou localhost) :
 * sur le lien téléphone en http (192.168.…), il manque. `getRandomValues`, lui, existe partout.
 */
export function nouvelId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const o = crypto.getRandomValues(new Uint8Array(16));
  o[6] = (o[6] & 0x0f) | 0x40; // version 4
  o[8] = (o[8] & 0x3f) | 0x80; // variante RFC 4122
  const h = Array.from(o, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function idNavigateur(): string {
  try {
    let id = localStorage.getItem(CLE);
    if (!id) {
      id = nouvelId();
      localStorage.setItem(CLE, id);
    }
    return id;
  } catch {
    return nouvelId();
  }
}
