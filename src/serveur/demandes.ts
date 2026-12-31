// Demandes que la mairie a déjà (tableau, courriels) : tri par des règles, rejeu, puis ajout aux incidents.
// Aucune IA et aucun service extérieur ici : rien ne sort du site.
import { createHash } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { base, enTransaction, schema, verrouillerVille, type Base } from "../donnees/db";
import { appliquerMotsSecurite, categorie as infoCategorie, relevePolice } from "../domaine/categories";
import { dansPolygone, type Position } from "../domaine/geo";
import type { DemandeBrute } from "../domaine/import-demandes";
import { indexerRues, localiser, type IndexRues } from "../domaine/localiser";
import { rejouer, type BilanRejeu } from "../domaine/rejeu";
import { classerTexte } from "../domaine/types-incident";
import { exempleDemandes } from "../donnees/exemple-demandes";
import { CATEGORIE_A_CLASSER, journaliser, rattacherSignalement } from "./incidents";
import { ville, type VilleChargee } from "./ville";

const CONFIANCE_REGLES = 0.6; // classé par des mots reconnus : au seuil, jamais présenté comme sûr
const index = new Map<string, IndexRues>();

function ruesDe(v: VilleChargee): IndexRues {
  let i = index.get(v.slug);
  if (!i) {
    i = indexerRues(v.troncons.features.map((t) => ({ nom: t.properties.nom, coords: t.geometry.coordinates as Position[] })));
    index.set(v.slug, i);
  }
  return i;
}

interface DemandePrete { brute: DemandeBrute; position: Position; categorie: string; type: string; gravite: number; date: string }

function preparer(v: VilleChargee, demandes: DemandeBrute[], maintenant: Date) {
  const rues = ruesDe(v);
  const pretes: DemandePrete[] = [];
  const nonLocalisees: string[] = [];
  const police: string[] = [];
  for (const d of demandes) {
    if (relevePolice(d.texte)) {
      police.push(d.texte.slice(0, 80));
      continue;
    }
    const donnee = d.position && dansPolygone(d.position, v.contour.geometry) ? d.position : null;
    const position = donnee ?? (d.adresse ? localiser(d.adresse, rues) : null)?.position ?? localiser(d.texte, rues)?.position;
    if (!position) {
      nonLocalisees.push([d.texte.slice(0, 80), d.adresse].filter(Boolean).join(" · "));
      continue;
    }
    const classe = classerTexte(d.texte);
    const code = classe?.categorie ?? CATEGORIE_A_CLASSER;
    pretes.push({ brute: d, position, categorie: code, type: classe?.libelle ?? "À classer", gravite: appliquerMotsSecurite(infoCategorie(code)?.graviteBase ?? 2, d.texte).gravite, date: d.date ?? maintenant.toISOString() });
  }
  return { pretes, nonLocalisees, police };
}

export interface ApercuDemandes {
  recues: number;
  ouvertes: number;
  dejaTraitees: number;
  aClasser: number;
  police: string[];
  nonLocalisees: string[];
  rejeu: BilanRejeu | null;
}

/** Avant d'ajouter quoi que ce soit : ce qui a été compris, et ce que le tri aurait changé. */
export async function apercuDemandes(demandes: DemandeBrute[], maintenant = new Date()): Promise<ApercuDemandes> {
  const { pretes, nonLocalisees, police } = preparer(await ville(), demandes, maintenant);
  const classees = pretes.filter((p) => p.categorie !== CATEGORIE_A_CLASSER);
  const ouvertes = pretes.filter((p) => !p.brute.clotureLe);
  const aRejouer = classees.filter((p) => !p.brute.clotureLe);
  return { recues: demandes.length, ouvertes: ouvertes.length, dejaTraitees: pretes.length - ouvertes.length, aClasser: pretes.length - classees.length, police, nonLocalisees, rejeu: aRejouer.length > 1 ? rejouer(aRejouer) : null };
}

/** Le même contenu importé deux fois garde le même numéro : il n'est ajouté qu'une fois. */
function numeroteur(slug: string) {
  const vus = new Map<string, number>();
  return (d: DemandeBrute) => {
    const cle = JSON.stringify([slug, d.date, d.adresse, d.texte, d.position]);
    const n = (vus.get(cle) ?? 0) + 1;
    vus.set(cle, n);
    return `import-${createHash("sha256").update(`${cle}#${n}`).digest("hex").slice(0, 32)}`;
  };
}

/** À envoyer par paquets, dans l'ordre d'arrivée : un paquet passe en entier ou pas du tout. */
export async function importerDemandes(demandes: DemandeBrute[], exemple: boolean, maintenant = new Date()) {
  const v = await ville();
  const { pretes, nonLocalisees, police } = preparer(v, demandes, maintenant);
  const numero = numeroteur(v.slug);
  const lignes = pretes.map((p) => ({ ...p, id: numero(p.brute) }));
  return enTransaction(await base(), async (tx) => {
    await verrouillerVille(tx, v.slug);
    const connus = lignes.length ? await tx.select({ id: schema.signalements.id }).from(schema.signalements).where(inArray(schema.signalements.id, lignes.map((l) => l.id))) : [];
    const deja = new Set(connus.map((c) => c.id));
    const nouvelles = lignes.filter((l) => !deja.has(l.id));
    for (const l of nouvelles) await ajouter(tx, v, l, exemple);
    return { ajoutees: nouvelles.length, deja: deja.size, nonLocalisees: nonLocalisees.length, police: police.length };
  });
}

async function ajouter(tx: Base, v: VilleChargee, l: DemandePrete & { id: string }, exemple: boolean) {
  const confiance = l.categorie === CATEGORIE_A_CLASSER ? 0 : CONFIANCE_REGLES;
  const analyse = { simulee: true, categorie: l.categorie, gravite: l.gravite, confiance, note: "classé par des règles à l'import" };
  await tx.insert(schema.signalements).values({
    id: l.id, ville: v.slug, texte: l.brute.texte, lon: l.position[0], lat: l.position[1], sourcePosition: "import", navigateurId: l.id,
    categorieIa: l.categorie, reponseIa: analyse, origine: exemple ? "synthetique" : "import", traitement: "enregistre", creeLe: l.date,
  });
  const inc = await rattacherSignalement(tx, v, l.id, l.categorie, { gravite: l.gravite, confiance, description: l.type, raison_gravite: "Classé par des mots reconnus dans la demande, sans IA.", simulee: true }, l.date);
  if (!l.brute.clotureLe) return;
  const resoluLe = l.brute.clotureLe < l.date ? l.date : l.brute.clotureLe;
  await tx.update(schema.incidents).set({ statut: "resolu", resoluLe, majLe: resoluLe }).where(eq(schema.incidents.id, inc.id));
  await journaliser(tx, { ...inc, statut: "resolu" }, "repare", "mairie", { source: "import" }, resoluLe);
}

export async function exempleDeLaVille(maintenant = new Date()) {
  return exempleDemandes((await ville()).troncons.features.map((t) => ({ nom: t.properties.nom, longueurM: t.properties.longueur_m, zone: Boolean(t.properties.zone_demo) })), maintenant);
}
