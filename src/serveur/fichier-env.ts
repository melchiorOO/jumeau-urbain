// Écrit des réglages dans .env sans toucher au reste du fichier (commentaires, autres clés).
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

/** Remplace ou ajoute des lignes CLE=valeur. Les commentaires en fin de ligne sont retirés de la ligne modifiée. */
export function majEnv(texte: string, valeurs: Record<string, string>): string {
  const restantes = new Map(Object.entries(valeurs));
  const lignes = texte.split(/\r?\n/).map((ligne) => {
    const m = /^\s*([A-Z0-9_]+)\s*=/.exec(ligne);
    if (!m || !restantes.has(m[1])) return ligne;
    const v = restantes.get(m[1])!;
    restantes.delete(m[1]);
    return `${m[1]}=${v}`;
  });
  while (lignes.length && lignes[lignes.length - 1] === "") lignes.pop();
  for (const [k, v] of restantes) lignes.push(`${k}=${v}`);
  return lignes.join("\n") + "\n";
}

/** Masque une clé : seuls les 4 derniers caractères restent lisibles. */
export function masquer(cle: string | undefined | null): string | null {
  if (!cle) return null;
  return cle.length <= 4 ? "••••" : `••••${cle.slice(-4)}`;
}

let derniereEcriture: Promise<unknown> = Promise.resolve();

/** Une écriture à la fois, par un fichier provisoire : une coupure ou deux demandes ensemble n'effacent aucun secret. */
export function ecrireEnv(valeurs: Record<string, string>): Promise<void> {
  const ecriture = derniereEcriture.then(() => ecrire(valeurs));
  derniereEcriture = ecriture.catch(() => {});
  return ecriture;
}

async function ecrire(valeurs: Record<string, string>) {
  const fichier = path.join(process.cwd(), ".env");
  const actuel = await readFile(fichier, "utf8").catch((e: NodeJS.ErrnoException) => {
    if (e.code === "ENOENT") return "";
    throw e;
  });
  const provisoire = `${fichier}.nouveau`; // ignoré par Git, comme tout .env*
  await writeFile(provisoire, majEnv(actuel, valeurs), "utf8");
  await rename(provisoire, fichier);
  for (const [k, v] of Object.entries(valeurs)) process.env[k] = v;
}
