// npm run telephone : ouvre le site (déjà lancé par npm run v1) sur un téléphone, en HTTPS, par un tunnel temporaire.
// Le tunnel est public tant que cette fenêtre reste ouverte : il se ferme avec Ctrl + C, et tout seul après 2 h.
import { spawn } from "node:child_process";
import qrcode from "qrcode-terminal";
import { preparerEnv } from "./preparer";
import { adresseTunnel, cheminCloudflared, dureeMaxHeures } from "./tunnel";

const PORT = Number(process.env.PORT ?? 3000);

async function siteLance() {
  try {
    return (await fetch(`http://localhost:${PORT}/`)).ok;
  } catch {
    return false;
  }
}

async function principal() {
  if (!(await siteLance())) {
    console.error(`\n✘ Le site ne répond pas sur http://localhost:${PORT}.\n  Lancez d'abord, dans un autre terminal : npm run v1\n`);
    process.exit(1);
  }
  const exe = cheminCloudflared();
  if (!exe) {
    console.error("\n✘ cloudflared est introuvable. Installez-le une fois :\n  winget install --id Cloudflare.cloudflared -e\n  puis relancez npm run telephone.\n");
    process.exit(1);
  }
  const env = preparerEnv();
  const heures = dureeMaxHeures(process.argv);
  console.log("\n▶ Ouverture du tunnel HTTPS (tunnel rapide Cloudflare, sans compte)…");
  const t = spawn(exe, ["tunnel", "--no-autoupdate", "--url", `http://localhost:${PORT}`], { stdio: ["ignore", "pipe", "pipe"] });
  let annonce = false;
  const lire = (morceau: Buffer) => {
    const url = adresseTunnel(morceau.toString());
    if (!url || annonce) return;
    annonce = true;
    console.log(`
════════════════════════════════════════════════════════
  Sur le téléphone, scannez ce code ou tapez l'adresse :
`);
    qrcode.generate(url, { small: true });
    console.log(`
  ${url}

  Habitant : ${url}/signaler
  Agent    : ${url}/agent   (code ${env.CODE_AGENT})
  Mairie   : ${url}/mairie  (code ${env.CODE_MAIRIE})

  ⚠ Cette adresse est publique tant que cette fenêtre est ouverte.
    Fermeture : Ctrl + C (automatique dans ${heures} h).
    Ne la partagez qu'avec l'équipe.
════════════════════════════════════════════════════════
`);
  };
  t.stdout.on("data", lire);
  t.stderr.on("data", lire);
  const fermer = (raison: string) => {
    console.log(`\n■ ${raison} : tunnel fermé. Le site reste accessible sur cet ordinateur.`);
    t.kill();
  };
  const minuteur = setTimeout(() => fermer(`Durée maximale de ${heures} h atteinte`), heures * 3_600_000);
  setTimeout(() => {
    if (!annonce) console.error("\n… Toujours pas d'adresse après 60 s : vérifiez la connexion Internet (un réseau d'école ou d'entreprise peut bloquer le tunnel).");
  }, 60_000);
  process.on("SIGINT", () => fermer("Arrêt demandé"));
  t.on("exit", (code) => {
    clearTimeout(minuteur);
    if (!annonce && code) console.error(`\n✘ cloudflared s'est arrêté (code ${code}).`);
    process.exit(0);
  });
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
