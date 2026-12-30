// npm run v1 : installe si besoin, prépare la base et la démo, construit, démarre sur le port 3000.
// --ouvrir (LANCER.bat) : ouvre le navigateur quand le site répond.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { preparerEnv, copierWorkerCarte } from "./preparer";

const RACINE = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT ?? 3000);
const sansBuild = process.argv.includes("--sans-build");

function lancer(cmd: string, args: string[], titre: string) {
  console.log(`\n▶ ${titre}…`);
  const r = spawnSync(cmd, args, { cwd: RACINE, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) {
    console.error(`\n✘ Échec : ${titre}. Lisez le message ci-dessus.`);
    process.exit(r.status ?? 1);
  }
}

function portLibre(port: number): Promise<boolean> {
  return new Promise((res) => {
    const s = net.createServer();
    s.once("error", () => res(false));
    s.once("listening", () => s.close(() => res(true)));
    s.listen(port, "0.0.0.0");
  });
}

/** Adresses de cet ordinateur sur le réseau local, pour l'ouvrir depuis un téléphone. */
function adressesLocales(): string[] {
  return Object.values(networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(i.address)).map((i) => `http://${i!.address}:${PORT}`);
}

async function ouvrirQuandPret() {
  const url = `http://localhost:${PORT}/dev`;
  const ESSAIS = 60;
  for (let k = 0; k < ESSAIS; k++) {
    if (await fetch(url).then((r) => r.ok, () => false)) {
      if (process.platform === "win32") spawn("cmd", ["/c", "start", "", url], { stdio: "ignore" });
      else spawn(process.platform === "darwin" ? "open" : "xdg-open", [url], { stdio: "ignore" }).on("error", () => undefined);
      return;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function principal() {
  if (!(await portLibre(PORT))) {
    console.error(`\n✘ Le port ${PORT} est déjà utilisé. Le site tourne peut-être déjà : ouvrez http://localhost:${PORT}\n  Sinon, fermez l'autre programme ou lancez avec un autre port : PORT=3001 npm run v1`);
    process.exit(1);
  }
  if (!existsSync(path.join(RACINE, "node_modules", "next"))) lancer("npm", ["install"], "Installation des dépendances (une seule fois)");
  const env = preparerEnv();
  copierWorkerCarte();
  lancer("npx", ["tsx", "scripts/demo.ts", "charger"], "Préparation de la base et des données de démonstration");
  if (!sansBuild || !existsSync(path.join(RACINE, ".next", "BUILD_ID"))) lancer("npx", ["next", "build"], "Construction du site (1 à 2 minutes)");

  console.log(`
════════════════════════════════════════════════════════
  Jumeau urbain : le site démarre.

  Sur cet ordinateur : http://localhost:${PORT}
  Code agent  : ${env.CODE_AGENT}
  Code mairie : ${env.CODE_MAIRIE}

  Sur un téléphone, même Wi-Fi : ${adressesLocales().join("  ou  ") || "aucun réseau trouvé"}
  Pour arrêter : Ctrl + C
════════════════════════════════════════════════════════
`);
  const serveur = spawn("npx", ["next", "start", "-p", String(PORT)], { cwd: RACINE, stdio: "inherit", shell: process.platform === "win32" });
  if (process.argv.includes("--ouvrir")) void ouvrirQuandPret();
  serveur.on("exit", (code) => process.exit(code ?? 0));
  process.on("SIGINT", () => serveur.kill("SIGINT"));
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
