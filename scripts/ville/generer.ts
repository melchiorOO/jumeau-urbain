// Générateur de fichier ville : `npm run ville -- "Nom de la ville" [--insee 13001] [--dep 13] [--gtfs-titre AIXENBUS]`
// Télécharge une fois les données ouvertes, les met au format de la section 6, valide le tout et produit le zip.
// Règle d'or : si une source échoue, on prend le repli et on note le manque. On n'invente jamais un lieu.
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import {
  fichiersVille,
  validerFichiersVille,
  type VilleJson,
  type TypeEquipement,
} from "../../src/domaine/fichier-ville";
import { distanceM, dansPolygone, dansEmprise, type Position } from "../../src/domaine/geo";
import { circulation } from "./circulation";

const UA = "jumeau-urbain-prototype/0.1 (prototype etudiant, usage ponctuel)";
const OVERPASS = process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";
const RACINE = path.resolve(__dirname, "../..");
const aujourdhui = new Date().toISOString().slice(0, 10);

type Feature = { type: "Feature"; geometry: { type: string; coordinates: unknown }; properties: Record<string, unknown> };

function arguments_() {
  const a = process.argv.slice(2);
  const opt = (nom: string) => {
    const i = a.indexOf(`--${nom}`);
    return i >= 0 ? a[i + 1] : undefined;
  };
  const nom = a.find((x, i) => !x.startsWith("--") && !(i > 0 && a[i - 1].startsWith("--")));
  return { nom, insee: opt("insee"), dep: opt("dep"), gtfsTitre: opt("gtfs-titre"), demo: opt("zone-demo") };
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init?.headers ?? {}) } });
  if (!r.ok) throw new Error(`${url.slice(0, 80)}… a répondu ${r.status}`);
  return (await r.json()) as T;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Overpass : peu de requêtes, espacées, résultat mis en cache dans villes/.cache. */
async function overpass(requete: string, cacheNom: string): Promise<{ elements: OsmElement[] }> {
  const dossierCache = path.join(RACINE, "villes", ".cache");
  await mkdir(dossierCache, { recursive: true });
  const fichier = path.join(dossierCache, `${cacheNom}.json`);
  if (existsSync(fichier)) return JSON.parse(await readFile(fichier, "utf8"));
  for (let essai = 1; essai <= 3; essai++) {
    try {
      const r = await fetch(OVERPASS, {
        method: "POST",
        headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(requete),
      });
      if (!r.ok) throw new Error(`Overpass ${r.status}`);
      const texte = await r.text();
      await writeFile(fichier, texte);
      return JSON.parse(texte);
    } catch (e) {
      console.warn(`  Overpass, essai ${essai} échoué : ${(e as Error).message}`);
      await pause(20_000 * essai);
    }
  }
  throw new Error("Overpass ne répond pas");
}

interface OsmElement {
  type: "node" | "way";
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string>;
  center?: { lat: number; lon: number };
}

const arrondi = (p: Position): Position => [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6];

function slugifier(nom: string) {
  return nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------- 1. Identité et contour ----------
interface CommuneApi {
  nom: string;
  code: string;
  population?: number;
  centre: { coordinates: Position };
  codeEpci?: string;
  codeDepartement: string;
  bbox: { coordinates: Position[][] };
  contour: { type: string; coordinates: unknown };
}

async function identite(nom: string, insee?: string, dep?: string) {
  const champs = "nom,code,population,surface,centre,codeEpci,codeDepartement,bbox,contour";
  const url = insee
    ? `https://geo.api.gouv.fr/communes/${insee}?fields=${champs}&format=json`
    : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(nom)}&fields=${champs}&format=json${dep ? `&codeDepartement=${dep}` : ""}`;
  const r = await json<CommuneApi | CommuneApi[]>(url);
  const liste = Array.isArray(r) ? r : [r];
  const normal = (s: string) => slugifier(s);
  const exactes = liste.filter((c) => normal(c.nom) === normal(nom) || insee);
  if (exactes.length === 0) throw new Error(`Aucune commune nommée « ${nom} ». Vérifiez l'orthographe ou donnez --insee.`);
  if (exactes.length > 1) {
    const choix = exactes.map((c) => `${c.nom} (département ${c.codeDepartement}, INSEE ${c.code})`).join("\n  ");
    throw new Error(`Plusieurs communes portent ce nom :\n  ${choix}\nRelancez avec --dep <département> ou --insee <code>.`);
  }
  return { commune: exactes[0], url };
}

// ---------- 2. Rues : découpage aux intersections, 20 à 200 m ----------
const TYPES_VOIES =
  "motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|pedestrian";

function decouperRues(elements: OsmElement[], contour: CommuneApi["contour"], zoneDemo: [number, number, number, number]) {
  const noeuds = new Map<number, Position>();
  for (const e of elements) if (e.type === "node" && e.lat !== undefined) noeuds.set(e.id, [e.lon!, e.lat]);
  const voies = elements.filter((e) => e.type === "way" && e.nodes && e.tags?.highway);
  // Un nœud partagé par plusieurs voies (ou deux fois par la même) est une intersection.
  const usage = new Map<number, number>();
  for (const v of voies) for (const n of v.nodes!) usage.set(n, (usage.get(n) ?? 0) + 1);

  const troncons: Feature[] = [];
  for (const v of voies) {
    const t = v.tags!;
    const sens = t.oneway === "yes" || t.oneway === "1" || t.junction === "roundabout" ? 1 : t.oneway === "-1" ? -1 : 0;
    const departementale = /^D\s?\d/i.test(t.ref ?? "");
    let morceau: number[] = [v.nodes![0]];
    const finir = () => {
      const coords = morceau.map((n) => noeuds.get(n)).filter(Boolean) as Position[];
      if (coords.length < 2) return;
      // Les morceaux trop longs sont recoupés en parts égales, pour rester sous 200 m.
      let longueur = 0;
      for (let i = 0; i < coords.length - 1; i++) longueur += distanceM(coords[i], coords[i + 1]);
      const parts = Math.max(1, Math.ceil(longueur / 200));
      const sousMorceaux = parts === 1 ? [{ ids: morceau, coords }] : recouper(morceau, coords, parts);
      sousMorceaux.forEach((sm, k) => {
        if (sm.coords.length < 2) return;
        let l = 0;
        for (let i = 0; i < sm.coords.length - 1; i++) l += distanceM(sm.coords[i], sm.coords[i + 1]);
        const milieu = sm.coords[Math.floor(sm.coords.length / 2)];
        if (!dansPolygone(milieu, contour)) return;
        const de = String(sm.ids[0]);
        const a = String(sm.ids[sm.ids.length - 1]);
        troncons.push({
          type: "Feature",
          geometry: { type: "LineString", coordinates: sm.coords.map(arrondi) },
          properties: {
            id: `t${v.id}-${de}-${a}${parts > 1 ? `-${k}` : ""}`,
            nom: t.name ?? null,
            categorie_voie: t.highway,
            sens_unique: sens,
            voie_departementale: departementale,
            longueur_m: Math.round(l * 10) / 10,
            de,
            a,
            zone_demo: dansEmprise(milieu, zoneDemo),
            ...circulation(t),
          },
        });
      });
    };
    for (let i = 1; i < v.nodes!.length; i++) {
      const n = v.nodes![i];
      morceau.push(n);
      if (i === v.nodes!.length - 1 || (usage.get(n) ?? 0) > 1) {
        finir();
        morceau = [n];
      }
    }
  }
  return troncons;
}

/** Recoupe un morceau en parts de longueur proche, aux sommets existants quand c'est possible. */
function recouper(ids: number[], coords: Position[], parts: number) {
  let total = 0;
  const cumul = [0];
  for (let i = 0; i < coords.length - 1; i++) cumul.push((total += distanceM(coords[i], coords[i + 1])));
  const res: { ids: string[]; coords: Position[] }[] = [];
  let debut = 0;
  for (let p = 1; p <= parts; p++) {
    const cible = (total * p) / parts;
    let fin = debut + 1;
    while (fin < coords.length - 1 && cumul[fin] < cible) fin++;
    if (p === parts) fin = coords.length - 1;
    const idsMorceau = ids.slice(debut, fin + 1).map(String);
    // Un point intermédiaire sans nœud propre reçoit un identifiant dérivé, stable.
    res.push({ ids: idsMorceau, coords: coords.slice(debut, fin + 1) });
    debut = fin;
    if (debut >= coords.length - 1) break;
  }
  return res;
}

// ---------- 3. Équipements ----------
function point(id: string, pos: Position, nom: string | null, type: TypeEquipement, source: string, sensible: boolean): Feature {
  return { type: "Feature", geometry: { type: "Point", coordinates: arrondi(pos) }, properties: { id, nom, type, source, sensible } };
}

async function ecoles(insee: string, manques: string[], sources: VilleJson["sources"]): Promise<Feature[]> {
  const base = "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/records";
  const res: Feature[] = [];
  try {
    for (let offset = 0; offset < 2000; offset += 100) {
      const url = `${base}?where=code_commune%3D%22${insee}%22&limit=100&offset=${offset}&select=identifiant_de_l_etablissement,nom_etablissement,type_etablissement,latitude,longitude,etat`;
      const r = await json<{ results: Record<string, unknown>[] }>(url);
      for (const e of r.results) {
        if (typeof e.latitude !== "number" || typeof e.longitude !== "number") continue;
        if (e.etat && e.etat !== "OUVERT") continue;
        res.push(point(`ecole-${e.identifiant_de_l_etablissement}`, [e.longitude, e.latitude], String(e.nom_etablissement ?? "École"), "ecole", "education", true));
      }
      if (r.results.length < 100) break;
    }
    sources.push({ nom: "Annuaire de l'éducation (data.education.gouv.fr)", url: base, recupere_le: aujourdhui, licence: "Licence Ouverte 2.0" });
  } catch (e) {
    manques.push(`Écoles : annuaire de l'éducation indisponible (${(e as Error).message}), repli sur OpenStreetMap.`);
  }
  return res;
}

async function equipementsSportifs(insee: string, manques: string[], sources: VilleJson["sources"]): Promise<Feature[]> {
  const base = "https://equipements.sports.gouv.fr/api/explore/v2.1/catalog/datasets/data-es/records";
  const parInstallation = new Map<string, Feature>();
  try {
    for (let offset = 0; offset < 5000; offset += 100) {
      const url = `${base}?where=new_code%3D%22${insee}%22&limit=100&offset=${offset}&select=inst_numero,inst_nom,equip_type_famille,equip_type_name,equip_coordonnees`;
      const r = await json<{ results: Record<string, unknown>[] }>(url);
      for (const e of r.results) {
        const famille = `${e.equip_type_famille ?? ""} ${e.equip_type_name ?? ""}`.toLowerCase();
        const c = e.equip_coordonnees as { lon: number; lat: number } | null;
        if (!c) continue;
        const type: TypeEquipement | null = /bassin|piscine|natation/.test(famille)
          ? "piscine"
          : /salle|gymnase|multisport/.test(famille)
            ? "gymnase"
            : null;
        if (!type) continue;
        const id = `es-${e.inst_numero}`;
        if (!parInstallation.has(id)) parInstallation.set(id, point(id, [c.lon, c.lat], String(e.inst_nom ?? "Équipement sportif"), type, "data-es", true));
      }
      if (r.results.length < 100) break;
    }
    sources.push({ nom: "Data ES, équipements sportifs (ministère des Sports)", url: base, recupere_le: aujourdhui, licence: "Licence Ouverte 2.0" });
  } catch (e) {
    manques.push(`Équipements sportifs : Data ES indisponible (${(e as Error).message}), repli sur OpenStreetMap.`);
  }
  return [...parInstallation.values()];
}

/** Arrêts depuis le GTFS du réseau, trouvé sur transport.data.gouv.fr par le titre de la ressource. */
async function arretsGtfs(titre: string, contour: CommuneApi["contour"], manques: string[], sources: VilleJson["sources"]): Promise<Feature[] | null> {
  try {
    const jeux = await json<{ title: string; page_url?: string; resources: { title: string; format: string; original_url?: string; url?: string }[] }[]>(
      "https://transport.data.gouv.fr/api/datasets",
    );
    for (const j of jeux)
      for (const r of j.resources) {
        if (r.format !== "GTFS" || !r.title.toUpperCase().includes(titre.toUpperCase())) continue;
        const url = r.original_url ?? r.url!;
        const zipR = await fetch(url, { headers: { "User-Agent": UA } });
        if (!zipR.ok) throw new Error(`GTFS ${zipR.status}`);
        const zip = await JSZip.loadAsync(await zipR.arrayBuffer());
        const stops = await zip.file("stops.txt")?.async("string");
        if (!stops) throw new Error("stops.txt absent du GTFS");
        const lignes = stops.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
        const entete = decouperCsv(lignes[0]);
        const iId = entete.indexOf("stop_id"), iNom = entete.indexOf("stop_name"), iLat = entete.indexOf("stop_lat"), iLon = entete.indexOf("stop_lon"), iType = entete.indexOf("location_type");
        const res: Feature[] = [];
        for (const l of lignes.slice(1)) {
          const c = decouperCsv(l);
          if (iType >= 0 && c[iType] && c[iType] !== "0") continue;
          const p: Position = [Number(c[iLon]), Number(c[iLat])];
          if (!Number.isFinite(p[0]) || !dansPolygone(p, contour)) continue;
          res.push(point(`arret-${c[iId]}`, p, c[iNom] || null, "arret_bus", "gtfs", true));
        }
        // L'adresse du flux contient un jeton publié par transport.data.gouv.fr : on cite la page du jeu, pas le lien direct.
        sources.push({ nom: `GTFS « ${r.title.trim()} » (${j.title})`, url: j.page_url ?? "https://transport.data.gouv.fr", recupere_le: aujourdhui, licence: "Licence ouverte (voir la page du jeu de données)" });
        return res;
      }
    manques.push(`Arrêts : aucun GTFS « ${titre} » trouvé sur transport.data.gouv.fr, repli sur OpenStreetMap.`);
  } catch (e) {
    manques.push(`Arrêts : GTFS indisponible (${(e as Error).message}), repli sur OpenStreetMap.`);
  }
  return null;
}

function decouperCsv(ligne: string): string[] {
  const res: string[] = [];
  let cur = "", guillemets = false;
  for (let i = 0; i < ligne.length; i++) {
    const ch = ligne[i];
    if (ch === '"') {
      if (guillemets && ligne[i + 1] === '"') { cur += '"'; i++; } else guillemets = !guillemets;
    } else if (ch === "," && !guillemets) { res.push(cur); cur = ""; } else cur += ch;
  }
  res.push(cur);
  return res;
}

function organismesParDefaut(nomVille: string, nomEpci: string | null, nomDep: string | null) {
  return {
    organismes: [
      { id: "ville", nom: `Ville de ${nomVille}`, type: "commune", parent: null, contact: null, a_confirmer: false },
      { id: "ville-voirie", nom: "Service voirie", type: "service", parent: "ville", contact: null, a_confirmer: true },
      { id: "ville-proprete", nom: "Service propreté", type: "service", parent: "ville", contact: null, a_confirmer: true },
      { id: "ville-eclairage", nom: "Service éclairage public", type: "service", parent: "ville", contact: null, a_confirmer: true },
      { id: "ville-espaces-verts", nom: "Service espaces verts", type: "service", parent: "ville", contact: null, a_confirmer: true },
      { id: "ville-astreinte", nom: "Astreinte technique", type: "service", parent: "ville", contact: null, a_confirmer: true },
      ...(nomEpci ? [{ id: "metropole", nom: nomEpci, type: "epci", parent: null, contact: null, a_confirmer: true }] : []),
      ...(nomDep ? [{ id: "departement", nom: `Département ${nomDep}`, type: "departement", parent: null, contact: null, a_confirmer: true }] : []),
      { id: "enedis", nom: "Enedis", type: "reseau", parent: null, contact: null, a_confirmer: true },
      { id: "gestionnaire-eau", nom: "Gestionnaire de l'eau et de l'assainissement (à identifier)", type: "reseau", parent: null, contact: null, a_confirmer: true },
    ],
    regles: [
      { categorie: "voirie", si: { voie_departementale: true }, vers: nomDep ? "departement" : "ville-voirie", a_confirmer: true },
      { categorie: "voirie", vers: "ville-voirie", a_confirmer: true },
      { categorie: "dechets", vers: nomEpci ? "metropole" : "ville-proprete", a_confirmer: true },
      { categorie: "tags", vers: "ville-proprete", a_confirmer: true },
      { categorie: "eclairage", vers: "ville-eclairage", a_confirmer: true },
      { categorie: "mobilier", vers: "ville-voirie", a_confirmer: true },
      { categorie: "espaces_verts", vers: "ville-espaces-verts", a_confirmer: true },
      { categorie: "eau_reseaux", si: { mot: "cable" }, vers: "enedis", a_confirmer: true },
      { categorie: "eau_reseaux", vers: "gestionnaire-eau", a_confirmer: true },
      { categorie: "nuisances", vers: "ville", a_confirmer: true },
    ],
    par_defaut: "ville",
  };
}

async function principal() {
  const { nom, insee, dep, gtfsTitre, demo } = arguments_();
  if (!nom && !insee) {
    console.error('Usage : npm run ville -- "Nom de la ville" [--dep 13] [--insee 13001] [--gtfs-titre AIXENBUS] [--zone-demo ouest,sud,est,nord]');
    process.exit(1);
  }
  console.log(`\n▶ Ville : ${nom ?? insee}`);
  const manques: string[] = [];
  const sources: VilleJson["sources"] = [];

  const { commune, url: urlGeo } = await identite(nom ?? "", insee, dep);
  sources.push({ nom: "geo.api.gouv.fr (identité, contour)", url: urlGeo, recupere_le: aujourdhui, licence: "Licence Ouverte 2.0" });
  const slug = slugifier(commune.nom);
  const anneau = commune.bbox.coordinates[0];
  const emprise: [number, number, number, number] = [anneau[0][0], anneau[0][1], anneau[2][0], anneau[2][1]];
  console.log(`  ${commune.nom}, INSEE ${commune.code}, ${commune.population ?? "?"} habitants`);

  let nomEpci: string | null = null;
  if (commune.codeEpci) nomEpci = (await json<{ nom: string }>(`https://geo.api.gouv.fr/epcis/${commune.codeEpci}?fields=nom`).catch(() => ({ nom: null as unknown as string }))).nom;
  const nomDep = (await json<{ nom: string }>(`https://geo.api.gouv.fr/departements/${commune.codeDepartement}`).catch(() => ({ nom: null as unknown as string }))).nom;

  // Centre : pour Aix, on garde le centre-ville historique (le centre géométrique tombe en campagne).
  const centresConnus: Record<string, Position> = { "13001": [5.4474, 43.5297] };
  const centre = centresConnus[commune.code] ?? commune.centre.coordinates;
  const zoneDemo: [number, number, number, number] = demo
    ? (demo.split(",").map(Number) as [number, number, number, number])
    : [centre[0] - 0.018, centre[1] - 0.014, centre[0] + 0.018, centre[1] + 0.012];

  const bboxOverpass = `${emprise[1]},${emprise[0]},${emprise[3]},${emprise[2]}`;
  console.log("  Rues (OpenStreetMap, Overpass)…");
  const rues = await overpass(`[out:json][timeout:180];way["highway"~"^(${TYPES_VOIES})$"](${bboxOverpass});out body;>;out skel qt;`, `${slug}-rues`);
  const troncons = decouperRues(rues.elements, commune.contour, zoneDemo);
  console.log(`  ${troncons.length} tronçons`);
  sources.push({ nom: "OpenStreetMap via Overpass (rues, ralentisseurs, lampadaires, équipements en repli)", url: OVERPASS, recupere_le: aujourdhui, licence: "ODbL, © les contributeurs d'OpenStreetMap" });

  await pause(5_000);
  console.log("  Points d'intérêt (OpenStreetMap)…");
  const pts = await overpass(
    `[out:json][timeout:120];(node["traffic_calming"](${bboxOverpass});node["highway"="street_lamp"](${bboxOverpass});nwr["amenity"~"^(school|hospital|townhall)$"](${bboxOverpass});nwr["leisure"="sports_centre"](${bboxOverpass});node["highway"="bus_stop"](${bboxOverpass}););out center tags;`,
    `${slug}-points`,
  );
  const posOsm = (e: OsmElement): Position | null => (e.lat !== undefined ? [e.lon!, e.lat] : e.center ? [e.center.lon, e.center.lat] : null);
  const osm = (filtre: (t: Record<string, string>) => boolean) =>
    pts.elements.filter((e) => e.tags && filtre(e.tags)).map((e) => ({ e, p: posOsm(e) })).filter((x): x is { e: OsmElement; p: Position } => !!x.p && dansPolygone(x.p, commune.contour));

  const obstacles = osm((t) => !!t.traffic_calming && t.traffic_calming !== "no").map(({ e, p }) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: arrondi(p) },
    properties: { id: `osm-${e.id}`, nature: e.tags!.traffic_calming },
  }));
  const lampadaires = osm((t) => t.highway === "street_lamp").map(({ e, p }) => point(`osm-${e.id}`, p, null, "lampadaire", "osm", false));
  if (lampadaires.length < 50) manques.push(`Lampadaires : seulement ${lampadaires.length} dans OpenStreetMap, la couverture est très partielle.`);

  console.log("  Écoles, équipements sportifs, arrêts…");
  let listeEcoles = await ecoles(commune.code, manques, sources);
  if (listeEcoles.length === 0) listeEcoles = osm((t) => t.amenity === "school").map(({ e, p }) => point(`osm-${e.id}`, p, e.tags!.name ?? "École", "ecole", "osm", true));
  let sports = await equipementsSportifs(commune.code, manques, sources);
  if (sports.length === 0) sports = osm((t) => t.leisure === "sports_centre").map(({ e, p }) => point(`osm-${e.id}`, p, e.tags!.name ?? "Équipement sportif", "gymnase", "osm", true));
  const hopitaux = osm((t) => t.amenity === "hospital").map(({ e, p }) => point(`osm-${e.id}`, p, e.tags!.name ?? "Hôpital", "hopital", "osm", true));
  manques.push("Hôpitaux : FINESS non intégré dans cette version, positions tirées d'OpenStreetMap.");
  const mairies = osm((t) => t.amenity === "townhall").map(({ e, p }) => point(`osm-${e.id}`, p, e.tags!.name ?? "Mairie", "mairie", "osm", false));

  let arrets = gtfsTitre ? await arretsGtfs(gtfsTitre, commune.contour, manques, sources) : null;
  if (!arrets) {
    if (!gtfsTitre) manques.push("Arrêts : pas de GTFS indiqué (--gtfs-titre), arrêts tirés d'OpenStreetMap.");
    arrets = osm((t) => t.highway === "bus_stop").map(({ e, p }) => point(`osm-${e.id}`, p, e.tags!.name ?? null, "arret_bus", "osm", true));
  }
  manques.push("Rues : voies de service, chemins et pistes non chargés (seulement les voies circulées et piétonnes).");
  manques.push("Sens uniques, limitations de vitesse et voies privées : repris d'OpenStreetMap, non vérifiés sur place. Limitation absente quand elle est inconnue.");

  const ville: VilleJson = {
    format: "1.0",
    nom: commune.nom,
    slug,
    code_insee: commune.code,
    code_departement: commune.codeDepartement,
    code_epci: commune.codeEpci ?? null,
    population: commune.population ?? null,
    centre,
    emprise,
    zone_demo: zoneDemo,
    fuseau: "Europe/Paris",
    sources,
    manques,
  };
  const fc = (features: unknown[]) => ({ type: "FeatureCollection", features });
  const textes = {
    ville: JSON.stringify(ville, null, 2),
    contour: JSON.stringify({ type: "Feature", geometry: commune.contour, properties: { nom: commune.nom, code_insee: commune.code } }),
    troncons: JSON.stringify(fc(troncons)),
    equipements: JSON.stringify(fc([...listeEcoles, ...sports, ...hopitaux, ...mairies, ...lampadaires])),
    arrets: JSON.stringify(fc(arrets)),
    obstacles: JSON.stringify(fc(obstacles)),
    organismes: JSON.stringify(organismesParDefaut(commune.nom, nomEpci, nomDep), null, 2),
  };
  const v = validerFichiersVille(textes);
  if (!v.ok) throw new Error("Le fichier produit ne passe pas la validation :\n" + v.erreurs.join("\n"));

  const lisezmoi = `# ${commune.nom} : fichier ville

Généré le ${aujourdhui} par \`npm run ville\`. Format 1.0.

## Contenu
- ${troncons.length} tronçons de rue (dont ${troncons.filter((t) => t.properties.zone_demo).length} dans la zone de démo)
- ${listeEcoles.length} écoles, ${sports.length} équipements sportifs, ${hopitaux.length} hôpitaux, ${mairies.length} mairies, ${lampadaires.length} lampadaires
- ${arrets.length} arrêts de transport
- ${obstacles.length} ralentisseurs et passages surélevés

## Sources et licences
${sources.map((s) => `- ${s.nom}, récupéré le ${s.recupere_le}. Licence : ${s.licence}.`).join("\n")}

Données OpenStreetMap © les contributeurs d'OpenStreetMap, sous licence ODbL.

## Manques connus
${manques.map((m) => `- ${m}`).join("\n")}

## À compléter par la ville
- \`organismes.json\` : contacts laissés vides exprès. Les règles de répartition entre la commune, l'intercommunalité et le département sont des **hypothèses** (\`a_confirmer: true\`).
`;
  const dossier = path.join(RACINE, "villes", slug);
  await mkdir(dossier, { recursive: true });
  const zip = new JSZip();
  for (const [cle, nomFichier] of Object.entries(fichiersVille)) {
    const contenu = cle === "lisezmoi" ? lisezmoi : textes[cle as keyof typeof textes];
    await writeFile(path.join(dossier, nomFichier), contenu);
    zip.file(nomFichier, contenu);
  }
  const tampon = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  await writeFile(path.join(RACINE, "villes", `${slug}.ville.zip`), tampon);
  console.log(`\n✔ Fichier ville prêt : villes/${slug}/ et villes/${slug}.ville.zip (${Math.round(tampon.length / 1024)} Ko)`);
  if (manques.length) console.log("  Manques :\n  - " + manques.join("\n  - "));
}

principal().catch((e) => {
  console.error(`\n✘ ${(e as Error).message}`);
  process.exit(1);
});
