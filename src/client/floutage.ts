// Floutage avant tout envoi à une IA externe (section 9).
// Version actuelle : aucun détecteur de visages ni de plaques n'est encore branché (voir lot 10).
// Conséquence voulue : floutageOk = false, donc la photo n'est JAMAIS envoyée à une IA externe ;
// le mode simulation, lui, ne l'envoie nulle part.
export async function flouterPourEnvoi(canevas: HTMLCanvasElement): Promise<{ canevas: HTMLCanvasElement; ok: boolean; visages: number }> {
  return { canevas, ok: false, visages: 0 };
}
