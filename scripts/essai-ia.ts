// npm run ia:essai -- <photo.jpg> --sans-visage [--texte "ça fait trois semaines"]
// Un seul appel réel au fournisseur choisi dans .env (IA_FOURNISSEUR, clé, modèle), pour vérifier la connexion.
// La photo ne passe pas par le floutage du navigateur : utilisez une photo SANS visage ni plaque, et confirmez-le.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { analyserPhoto } from "../src/ia/analyse";
import { modeIa } from "../src/serveur/etat-ia";

const RACINE = path.resolve(__dirname, "..");

async function principal() {
  const args = process.argv.slice(2);
  const fichier = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--texte");
  const i = args.indexOf("--texte");
  const texte = i >= 0 ? args[i + 1] ?? "" : "";
  if (existsSync(path.join(RACINE, ".env"))) process.loadEnvFile(path.join(RACINE, ".env"));
  const mode = modeIa();
  if (mode.fournisseur === "simulation") return fin("IA_FOURNISSEUR vaut « simulation » dans .env : rien à essayer. Mettez gemini ou mistral, la clé et le nom du modèle.");
  if (!mode.pret) return fin(`Clé ou modèle manquant pour ${mode.fournisseur} dans .env.`);
  if (!fichier || !existsSync(fichier)) return fin("Donnez le chemin d'une photo : npm run ia:essai -- C:\\chemin\\photo.jpg --sans-visage");
  if (!args.includes("--sans-visage")) return fin("Ajoutez --sans-visage pour confirmer que la photo ne montre ni visage ni plaque : elle part telle quelle chez le fournisseur.");
  const ext = path.extname(fichier).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  const octets = readFileSync(fichier);
  if (octets.length > 4 * 1024 * 1024) return fin("Photo trop lourde (plus de 4 Mo) : réduisez-la d'abord.");
  console.log(`Envoi à ${mode.fournisseur} (${mode.modele}), photo de ${Math.round(octets.length / 1024)} Ko…`);
  const debut = Date.now();
  const r = await analyserPhoto({ photoBase64: octets.toString("base64"), mime, texte, exempleId: null, floutageOk: true });
  console.log(`\nRéponse en ${((Date.now() - debut) / 1000).toFixed(1)} s :`);
  console.log(JSON.stringify(r, null, 2));
  if (r.erreur) return fin(`\n✘ L'appel n'a pas abouti : ${r.erreur}`);
  console.log(`\n✓ ${r.fournisseur} répond. Catégorie : ${r.categorie ?? "non reconnue"}, gravité ${r.gravite}, confiance ${Math.round(r.confiance * 100)} %.`);
}

function fin(message: string) {
  console.error(message);
  process.exit(1);
}

principal().catch((e) => fin(String(e)));
