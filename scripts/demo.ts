// npm run demo:charger | npm run demo:reinitialiser [-- --terrain]
// PGlite n'accepte qu'un processus : si le site tourne, on passe par lui (route protégée par le code mairie).
import { preparerEnv } from "./preparer";

const PORT = process.env.PORT ?? "3000";
const action = process.argv[2] === "reinitialiser" ? "reinitialiser" : "charger";
const aussiTerrain = process.argv.includes("--terrain");

async function parLeServeur(env: Record<string, string>): Promise<boolean> {
  const url = `http://localhost:${PORT}`;
  try {
    const s = await fetch(`${url}/api/session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: env.CODE_MAIRIE }) });
    if (!s.ok) return false;
    const cookie = (s.headers.get("set-cookie") ?? "").split(";")[0];
    const r = await fetch(`${url}/api/demo`, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify({ action, aussiTerrain }) });
    const corps = await r.json();
    console.log(corps.ok ? `Fait par le site en marche : ${JSON.stringify(corps.data)}` : `Erreur : ${corps.erreur}`);
    return true;
  } catch {
    return false;
  }
}

async function principal() {
  const env = preparerEnv();
  Object.assign(process.env, env);
  if (await parLeServeur(env)) return;
  const { base, fermerBase } = await import("../src/donnees/db");
  const { ville } = await import("../src/serveur/ville");
  const { chargerDemo, viderDemo, nombreIncidents } = await import("../src/donnees/demo");
  const db = await base();
  const v = await ville();
  if (action === "reinitialiser") {
    const r = await viderDemo(db, aussiTerrain);
    console.log(`Supprimés : ${r.incidents} incidents, ${r.signalements} signalements de démonstration.`);
  }
  const existants = await nombreIncidents(db);
  const synth = action === "reinitialiser" || existants === 0;
  if (synth) {
    const t = Date.now();
    const n = await chargerDemo(db, v);
    console.log(`Données de démonstration chargées : ${n} incidents de départ (avec doublons) en ${Math.round((Date.now() - t) / 1000)} s.`);
  } else console.log(`La base contient déjà ${existants} incidents : rien à charger (utilisez demo:reinitialiser).`);
  await fermerBase();
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
