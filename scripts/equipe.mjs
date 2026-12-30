// Qui travaille sur quoi. Une zone = une issue GitHub ; la personne assignée tient la zone.
// Sans dépendance : marche avant « npm install ». Lire ne demande pas de compte ; prendre et rendre demandent « gh auth login ».
//   npm run equipe                         l'état de toutes les zones
//   npm run equipe prendre <zone> "quoi"   réserver une zone et créer sa branche
//   npm run equipe rendre <zone>           libérer la zone
//   npm run equipe zones-touchees [base]   les zones modifiées par la branche
// « accueil » et « garde » sont appelés par Claude Code (.claude/settings.json).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LABEL_ZONE = "zone";
const CACHE_MS = 60_000;
const DELAI_MS = 8_000;
const JOURS_OUBLI = 2;

export const { zones } = JSON.parse(readFileSync(path.join(RACINE, "equipe/zones.json"), "utf8"));

/** La zone d'un fichier : le chemin le plus long qui correspond. */
export function zoneDe(fichier) {
  const f = fichier.replaceAll("\\", "/");
  let mieux = null, longueur = -1;
  for (const z of zones)
    for (const c of z.chemins) {
      const ok = c === "" || (c.endsWith("/") ? f.startsWith(c) : f === c);
      if (ok && c.length > longueur) [mieux, longueur] = [z, c.length];
    }
  return mieux;
}

/** Ce que le garde répond avant une modification. `prises` : id de zone → { qui, quoi }. */
export function verdict(zone, prises, moi) {
  const p = prises.get(zone.id);
  if (p && p.qui !== moi) return { decision: "ask", raison: `Zone « ${zone.id} » prise par ${p.qui}${p.quoi ? ` (${p.quoi})` : ""}. Préviens l'utilisateur et propose-lui d'en parler avec ${p.qui} avant de modifier.` };
  if (p) return null;
  // Le socle est partagé : il suffit de tenir une zone pour y faire une petite retouche.
  if (zone.partage && [...prises.values()].some((x) => x.qui === moi)) return null;
  return { decision: "deny", raison: `Personne ne tient la zone « ${zone.id} ». Réserve-la d'abord : npm run equipe prendre ${zone.id} "ce que tu vas faire" (voir AGENTS.md).` };
}

function gh(...args) {
  const portable = path.join(process.env.LOCALAPPDATA ?? homedir(), "Programs/gh-cli/bin/gh.exe");
  const options = { encoding: "utf8", cwd: RACINE, timeout: 20_000, stdio: ["ignore", "pipe", "pipe"] };
  try {
    return execFileSync("gh", args, options).trim();
  } catch (e) {
    if (e.code === "ENOENT" && existsSync(portable)) return execFileSync(portable, args, options).trim();
    throw e;
  }
}
const git = (...args) => execFileSync("git", args, { encoding: "utf8", cwd: RACINE, stdio: ["ignore", "pipe", "pipe"] }).trim();

function depot() {
  const m = git("remote", "get-url", "origin").match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/);
  if (!m) throw new Error("Le dépôt n'est pas relié à GitHub (remote origin).");
  return m[1];
}

function enCache(nom, dureeMs, calcul) {
  const f = path.join(tmpdir(), `equipe-${depot().replace("/", "-")}-${nom}.json`);
  if (existsSync(f) && Date.now() - statSync(f).mtimeMs < dureeMs) return JSON.parse(readFileSync(f, "utf8"));
  return calcul().then((v) => (writeFileSync(f, JSON.stringify(v)), v));
}

async function lireIssues() {
  const chemin = `repos/${depot()}/issues?labels=${LABEL_ZONE}&state=open&per_page=100`;
  try {
    return JSON.parse(gh("api", chemin));
  } catch {
    // Sans compte GitHub, un dépôt public se lit quand même (60 lectures par heure).
    const r = await fetch(`https://api.github.com/${chemin}`, { signal: AbortSignal.timeout(DELAI_MS), headers: { "User-Agent": "equipe-script" } });
    if (!r.ok) throw new Error(`GitHub ne répond pas (${r.status}).`);
    return r.json();
  }
}

/** id de zone → { numero, qui, quoi, depuis }. `qui` est null si la zone est libre. */
async function etat(frais = false) {
  const issues = await enCache("etat", frais ? 0 : CACHE_MS, lireIssues);
  const res = new Map();
  for (const i of issues) {
    const zone = i.body?.match(/<!-- zone:([a-z]+) -->/)?.[1];
    if (!zone) continue;
    res.set(zone, { numero: i.number, qui: i.assignees[0]?.login ?? null, quoi: i.body.match(/<!-- quoi:(.*?) -->/)?.[1] ?? "", depuis: i.updated_at });
  }
  return res;
}
const prisesDe = (e) => new Map([...e].filter(([, v]) => v.qui));
const moi = async () => (await enCache("moi", 24 * 3600_000, async () => ({ login: gh("api", "user", "--jq", ".login") }))).login;

function tableau(e, login) {
  return zones.map((z) => {
    const v = e.get(z.id);
    if (!v?.qui) return `  libre   ${z.id.padEnd(10)} ${z.nom}`;
    const jours = Math.floor((Date.now() - Date.parse(v.depuis)) / 86_400_000);
    return `  PRISE   ${z.id.padEnd(10)} ${v.qui === login ? `${v.qui} (toi)` : v.qui} : ${v.quoi || "sans précision"}${jours >= JOURS_OUBLI ? ` [sans nouvelles depuis ${jours} jours]` : ""}`;
  }).join("\n");
}

function changerQuoi(numero, quoi) {
  const corps = gh("api", `repos/${depot()}/issues/${numero}`, "--jq", ".body");
  const propre = quoi.replace(/[<>\r\n]/g, " ").replaceAll("--", "-").trim();
  gh("api", "-X", "PATCH", `repos/${depot()}/issues/${numero}`, "-f", `body=${corps.replace(/<!-- quoi:.*? -->/, () => `<!-- quoi:${propre.slice(0, 120)} -->`)}`);
}

async function prendre(id, quoi) {
  if (!zones.some((z) => z.id === id)) throw new Error(`Zone inconnue : ${id}. Zones : ${zones.map((z) => z.id).join(", ")}`);
  if (!quoi) throw new Error('Dis en quelques mots ce que tu vas faire : npm run equipe prendre ' + id + ' "…"');
  const login = await moi();
  const v = (await etat(true)).get(id);
  if (!v) throw new Error(`Aucune issue pour la zone ${id}.`);
  if (v.qui && v.qui !== login) throw new Error(`STOP : « ${id} » est prise par ${v.qui} (${v.quoi}). Parle-lui avant.`);
  gh("issue", "edit", String(v.numero), "--add-assignee", "@me");
  const assignes = JSON.parse(gh("api", `repos/${depot()}/issues/${v.numero}`)).assignees.map((a) => a.login);
  if (!assignes.includes(login)) throw new Error("GitHub a refusé : demande au propriétaire du dépôt de t'inviter (Settings, Collaborators).");
  // Deux personnes au même instant : la première assignée garde la zone.
  if (assignes[0] !== login) {
    gh("issue", "edit", String(v.numero), "--remove-assignee", "@me");
    throw new Error(`STOP : ${assignes[0]} vient de prendre « ${id} ».`);
  }
  changerQuoi(v.numero, quoi);
  gh("issue", "edit", String(v.numero), "--add-label", "en cours");
  gh("issue", "comment", String(v.numero), "--body", `Zone prise par ${login} : ${quoi}`);
  await etat(true);
  console.log(`Zone « ${id} » à toi. Lis equipe/zones/${id}.md.`);
  const actuelle = git("branch", "--show-current");
  if (actuelle !== "main") return console.log(`Tu restes sur la branche ${actuelle}.`);
  if (git("status", "--porcelain")) return console.log("Des fichiers sont déjà modifiés : crée ta branche toi-même (git switch -c zone/" + id + ").");
  git("fetch", "-q", "origin", "main");
  const branche = `zone/${id}-${new Date().toISOString().slice(0, 16).replace(/\D/g, "")}`;
  git("switch", "-q", "-c", branche, "--no-track", "origin/main");
  console.log(`Branche créée : ${branche}`);
}

async function rendre(id) {
  const login = await moi();
  const v = (await etat(true)).get(id);
  if (v?.qui !== login) throw new Error(`Tu ne tiens pas la zone « ${id} ».`);
  changerQuoi(v.numero, "");
  gh("issue", "edit", String(v.numero), "--remove-assignee", "@me", "--remove-label", "en cours");
  gh("issue", "comment", String(v.numero), "--body", `Zone rendue par ${login}.`);
  await etat(true);
  console.log(`Zone « ${id} » libérée.`);
}

/** Texte lu par Claude au début de chaque session. */
async function accueil() {
  let login = null;
  try { login = await moi(); } catch { /* pas encore connecté : dit plus bas */ }
  console.log(`Qui travaille sur quoi en ce moment :\n${tableau(await etat(true), login)}\n
Dis-le à l'utilisateur en une ou deux phrases dès ta première réponse (surtout les zones prises), puis suis AGENTS.md :
réserve la zone avant de modifier un fichier, et préviens l'utilisateur si sa demande touche la zone de quelqu'un d'autre.`);
  if (!login) console.log("GitHub n'est pas connecté sur ce PC : l'utilisateur doit installer gh (https://cli.github.com) puis lancer « gh auth login ».");
}

/** Avant chaque modification de fichier par Claude. Sans réseau ou sans compte, on laisse passer en le disant. */
async function garde() {
  const entree = JSON.parse(readFileSync(0, "utf8"));
  const cible = entree.tool_input?.file_path ?? entree.tool_input?.notebook_path;
  if (!cible) return;
  const relatif = path.relative(RACINE, path.resolve(cible));
  if (relatif.startsWith("..") || path.isAbsolute(relatif)) return;
  try { git("check-ignore", "-q", relatif); return; } catch { /* suivi par Git : on contrôle */ }
  let v;
  try {
    v = verdict(zoneDe(relatif), prisesDe(await etat()), await moi());
  } catch (e) {
    console.log(JSON.stringify({ systemMessage: `Zones non vérifiées (${String(e.message).split("\n")[0]}). Demande à l'équipe qui travaille sur quoi.` }));
    return;
  }
  if (v) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: v.decision, permissionDecisionReason: v.raison } }));
}

function zonesTouchees(base = "origin/main") {
  const parZone = new Map();
  for (const f of git("diff", "--name-only", `${base}...HEAD`).split("\n").filter(Boolean)) {
    const z = zoneDe(f).id;
    parZone.set(z, [...(parZone.get(z) ?? []), f]);
  }
  for (const [z, fichiers] of parZone) console.log(`- **${z}** : ${fichiers.length} fichier(s)\n${fichiers.map((f) => `  - \`${f}\``).join("\n")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [commande = "etat", ...args] = process.argv.slice(2);
  const commandes = {
    etat: async () => { let l = null; try { l = await moi(); } catch { /* lecture sans compte */ } console.log(tableau(await etat(true), l)); },
    prendre: () => prendre(args[0], args.slice(1).join(" ")),
    rendre: () => rendre(args[0]),
    "zones-touchees": () => zonesTouchees(args[0]),
    accueil, garde,
  };
  try {
    if (!commandes[commande]) throw new Error(`Commande inconnue : ${commande}. Choix : etat, prendre, rendre, zones-touchees.`);
    await commandes[commande]();
  } catch (e) {
    console.error(e.stderr?.toString().trim() || e.message);
    process.exitCode = 1;
  }
}
