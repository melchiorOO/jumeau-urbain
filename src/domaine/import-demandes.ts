// Lit les demandes qu'une mairie a déjà : tableau (CSV), courriels collés, ou une demande par ligne. Calcul pur.
import { normaliser } from "./categories";
import type { Position } from "./geo";

export const LIGNES_MAX = 500;
export const TEXTE_MAX = 500;
const ADRESSE_MAX = 200;

export interface DemandeBrute {
  texte: string;
  adresse: string;
  date: string | null; // ISO ; null : absente ou illisible
  clotureLe: string | null; // demande déjà traitée : elle nourrit l'historique de la rue
  position: Position | null;
}

const colonnes: Record<"texte" | "adresse" | "date" | "cloture" | "lon" | "lat", string[]> = {
  texte: ["demande", "description", "texte", "objet", "commentaire", "message", "probleme", "motif", "libelle", "type"],
  adresse: ["adresse", "lieu", "rue", "voie", "localisation"],
  date: ["date", "date demande", "date de la demande", "date declaration", "datedecl", "recu le", "recue le", "date de reception", "cree le"],
  cloture: ["cloture", "date cloture", "date de cloture", "traite le", "traitee le", "resolu le", "termine le", "date intervention", "date d intervention"],
  lon: ["lon", "lng", "longitude"],
  lat: ["lat", "latitude"],
};

/** Adresses électroniques et numéros de téléphone retirés : la mairie n'en a pas besoin ici. Les noms ne sont pas détectés. */
export function masquerContacts(texte: string): string {
  return texte.replace(/[^\s<>;,]+@[^\s<>;,]+\.[^\s<>;,]+/g, "[contact retiré]").replace(/(?:\+33|0033|\b0)\s?[1-9](?:[\s.-]?\d{2}){4}\b/g, "[contact retiré]");
}

const mois = ["janv", "fevr", "mars", "avr", "mai", "juin", "juil", "aout", "sept", "oct", "nov", "dec"];

/** Dates françaises (05/01/2027, 5 janvier 2027), ISO ou d'un courriel anglais. Une date future ou impossible est refusée. */
export function lireDate(brut: string | undefined, maintenant = new Date()): string | null {
  const s = (brut ?? "").trim();
  if (!s) return null;
  const heure = s.match(/(\d{1,2})\s?[:h]\s?(\d{2})/);
  const composer = (a: number, m: number, j: number) => {
    const d = new Date(a, m - 1, j, heure ? Number(heure[1]) : 8, heure ? Number(heure[2]) : 0);
    return d.getFullYear() === a && d.getMonth() === m - 1 && d.getDate() === j ? d : null;
  };
  let d: Date | null = null;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const fr = s.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/);
  const lettres = normaliser(s).match(/\b(\d{1,2})(?:er)? ([a-z]+) (\d{4})\b/);
  const m = lettres ? mois.findIndex((x) => lettres[2].startsWith(x)) : -1;
  if (iso) d = composer(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  else if (fr) d = composer(Number(fr[3]) + (fr[3].length === 2 ? 2000 : 0), Number(fr[2]), Number(fr[1]));
  else if (lettres && m >= 0) d = composer(Number(lettres[3]), m + 1, Number(lettres[1]));
  else if (/\d{4}/.test(s) && !Number.isNaN(Date.parse(s))) d = new Date(s);
  return d && d.getTime() <= maintenant.getTime() + 86_400_000 && d.getFullYear() >= 2000 ? new Date(Math.min(d.getTime(), maintenant.getTime())).toISOString() : null;
}

/** Tableau séparé par des points-virgules, virgules ou tabulations ; guillemets et retours à la ligne dans une case acceptés. */
export function lireCsv(texte: string): string[][] {
  const premiere = texte.slice(0, texte.indexOf("\n") < 0 ? undefined : texte.indexOf("\n"));
  const sep = [";", "\t", ","].map((c) => ({ c, n: premiere.split(c).length })).sort((a, b) => b.n - a.n)[0].c;
  const lignes: string[][] = [];
  let ligne: string[] = [], cellule = "", guillemets = false;
  const finCellule = () => { ligne.push(cellule.trim()); cellule = ""; };
  const finLigne = () => { finCellule(); if (ligne.some(Boolean)) lignes.push(ligne); ligne = []; };
  for (let k = 0; k < texte.length; k++) {
    const c = texte[k];
    if (guillemets) {
      if (c !== '"') cellule += c;
      else if (texte[k + 1] === '"') { cellule += '"'; k++; }
      else guillemets = false;
    } else if (c === '"' && !cellule.trim()) { guillemets = true; cellule = ""; }
    else if (c === sep) finCellule();
    else if (c === "\n") finLigne();
    else if (c !== "\r") cellule += c;
  }
  finLigne();
  return lignes;
}

const propre = (s: string, max: number) => masquerContacts(s).replace(/\s+/g, " ").trim().slice(0, max);

function depuisTableau(lignes: string[][], maintenant: Date): DemandeBrute[] | null {
  const entetes = lignes[0].map(normaliser);
  // L'ordre des synonymes compte : « demande » l'emporte sur « type » si les deux colonnes existent.
  const col = (c: keyof typeof colonnes) => colonnes[c].map((n) => entetes.indexOf(n)).find((k) => k >= 0) ?? -1;
  const [texte, adresse, date, cloture, lon, lat] = [col("texte"), col("adresse"), col("date"), col("cloture"), col("lon"), col("lat")];
  if (texte < 0 || entetes.length < 2) return null;
  const nombre = (s: string | undefined) => (s?.trim() ? Number(s.replace(",", ".")) : NaN);
  return lignes.slice(1).map((l) => {
    const position: Position = [nombre(l[lon]), nombre(l[lat])];
    return {
      texte: propre(l[texte] ?? "", TEXTE_MAX),
      adresse: propre(l[adresse] ?? "", ADRESSE_MAX),
      date: lireDate(l[date], maintenant),
      clotureLe: lireDate(l[cloture], maintenant),
      position: position.every(Number.isFinite) ? position : null,
    };
  });
}

/** Courriels collés à la suite : chacun commence par « De : ». L'expéditeur n'est jamais gardé. */
function depuisCourriels(texte: string, maintenant: Date): DemandeBrute[] {
  return texte.split(/^(?=\s*(?:De|From)\s*:)/im).filter((b) => b.trim()).map((bloc) => {
    const champ = (nom: string) => bloc.match(new RegExp(`^\\s*(?:${nom})\\s*:(.*)$`, "im"))?.[1].trim() ?? "";
    const corps = bloc.split(/\r?\n/).filter((l) => !/^\s*(?:De|From|À|A|To|Cc|Date|Envoyé|Sent|Objet|Subject)\s*:/i.test(l)).join(" ");
    return { texte: propre(`${champ("Objet|Subject")}. ${corps}`, TEXTE_MAX), adresse: "", date: lireDate(champ("Date|Envoyé|Sent"), maintenant), clotureLe: null, position: null };
  });
}

/** Reconnaît le format tout seul. Trié par date : c'est l'ordre d'arrivée. */
export function lireDemandes(brut: string, maintenant = new Date()): DemandeBrute[] {
  const texte = brut.replace(/^\uFEFF/, "").trim();
  if (!texte) return [];
  const tableau = lireCsv(texte);
  const liste =
    depuisTableau(tableau, maintenant) ??
    (/^\s*(?:De|From)\s*:/im.test(texte)
      ? depuisCourriels(texte, maintenant)
      : texte.split(/\r?\n/).map((l) => ({ texte: propre(l, TEXTE_MAX), adresse: "", date: null, clotureLe: null, position: null })));
  const fin = maintenant.toISOString();
  return liste.filter((d) => d.texte).sort((a, b) => (a.date ?? fin).localeCompare(b.date ?? fin));
}

/** Excel en français enregistre souvent en Windows-1252 : on essaie UTF-8, puis on s'adapte. */
export function decoderFichier(octets: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch {
    return new TextDecoder("windows-1252").decode(octets);
  }
}
