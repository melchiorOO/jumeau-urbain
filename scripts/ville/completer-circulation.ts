// Ajoute limitations de vitesse et voies privées à un fichier ville déjà généré, sans toucher au reste.
// npx tsx scripts/ville/completer-circulation.ts aix-en-provence
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { fichiersVille, schemaTroncons, schemaVilleJson } from "../../src/domaine/fichier-ville";
import { circulation } from "./circulation";

const OVERPASS = process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";
const UA = "jumeau-urbain-prototype/0.1 (prototype etudiant, usage ponctuel)";

async function principal() {
  const slug = process.argv[2];
  if (!slug) throw new Error("Usage : npx tsx scripts/ville/completer-circulation.ts <ville>");
  const villes = path.resolve(__dirname, "../../villes");
  const dossier = path.join(villes, slug);
  const [o, s, e, n] = schemaVilleJson.parse(JSON.parse(await readFile(path.join(dossier, fichiersVille.ville), "utf8"))).emprise;
  const requete = `[out:json][timeout:60];way["highway"][~"^(maxspeed|zone:maxspeed|source:maxspeed|access|vehicle|motor_vehicle)$"~"."](${s},${o},${n},${e});out tags;`;
  const r = await fetch(OVERPASS, { method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(requete) });
  if (!r.ok) throw new Error(`Overpass a répondu ${r.status}. Réessayez dans une minute.`);
  const { elements } = (await r.json()) as { elements: { id: number; tags: Record<string, string> }[] };
  if (!elements.length) throw new Error("Overpass n'a renvoyé aucune rue : rien n'est modifié.");
  const parVoie = new Map(elements.map((x) => [String(x.id), circulation(x.tags)]));

  const fichier = path.join(dossier, fichiersVille.troncons);
  const troncons = JSON.parse(await readFile(fichier, "utf8")) as { features: { properties: Record<string, unknown> }[] };
  for (const { properties: p } of troncons.features) {
    delete p.vitesse_max_kmh;
    delete p.acces_restreint;
    Object.assign(p, parVoie.get(String(p.id).match(/^t(\d+)-/)?.[1] ?? ""));
  }
  schemaTroncons.parse(troncons);
  const contenu = JSON.stringify(troncons);
  await writeFile(fichier, contenu);
  const archive = path.join(villes, `${slug}.ville.zip`);
  const zip = await JSZip.loadAsync(await readFile(archive));
  zip.file(fichiersVille.troncons, contenu);
  await writeFile(archive, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  const compte = (cle: string) => troncons.features.filter((t) => t.properties[cle]).length;
  console.log(`✔ ${troncons.features.length} tronçons : ${compte("vitesse_max_kmh")} avec limitation, ${compte("acces_restreint")} à accès restreint.`);
}

principal().catch((e) => {
  console.error(`✘ ${(e as Error).message}`);
  process.exit(1);
});
