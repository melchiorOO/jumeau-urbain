// Outils du tunnel téléphone, sans effet de bord (testés à part).
import { existsSync } from "node:fs";
import path from "node:path";

/** Adresse publique annoncée par cloudflared dans sa sortie (tunnel rapide, sans compte). */
export function adresseTunnel(texte: string): string | null {
  const m = texte.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  return m ? m[0] : null;
}

/** Emplacements Windows écrits en win32 : le calcul est le même quel que soit le système.
 * cloudflared dans le PATH ou aux emplacements d'installation de winget. */
export function cheminCloudflared(env: Record<string, string | undefined> = process.env, existe: (p: string) => boolean = existsSync): string | null {
  const candidats = [
    env.CLOUDFLARED,
    path.win32.join(env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "cloudflared", "cloudflared.exe"),
    path.win32.join(env.ProgramFiles ?? "C:\\Program Files", "cloudflared", "cloudflared.exe"),
    path.win32.join(env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Links", "cloudflared.exe"),
  ].filter((x): x is string => !!x);
  for (const c of candidats) if (existe(c)) return c;
  const dossiers = (env.PATH ?? env.Path ?? "").split(path.delimiter);
  for (const d of dossiers) for (const nom of ["cloudflared.exe", "cloudflared"]) if (d && existe(path.join(d, nom))) return path.join(d, nom);
  return null;
}

/** Durée maximale d'ouverture, en heures (par défaut 2, jamais plus de 8). */
export function dureeMaxHeures(args: string[]): number {
  const i = args.indexOf("--heures");
  const v = i >= 0 ? Number(args[i + 1]) : 2;
  return Number.isFinite(v) && v > 0 ? Math.min(v, 8) : 2;
}
