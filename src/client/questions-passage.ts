// Mémoire locale des questions « Toujours là ? » déjà posées (24 h par incident, revérifié par le serveur).
const CLE = "ju_passages_demandes";

export function lireDemandes(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "{}");
  } catch {
    return {};
  }
}

export function noterDemande(demandes: Record<string, string>, id: string): Record<string, string> {
  const n = { ...demandes, [id]: new Date().toISOString() };
  try {
    localStorage.setItem(CLE, JSON.stringify(n));
  } catch {
    /* stockage plein : la limite de 24 h reste vérifiée par le serveur */
  }
  return n;
}
