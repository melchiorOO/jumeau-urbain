// Navigation pas à pas sur l'itinéraire d'une tournée : où en est le véhicule, prochain virage, rue, distances.
// Calcul local, sans service extérieur : l'itinéraire vient du réseau des rues du fichier ville.
import { distanceM, type Position } from "./geo";

export type TypeManoeuvre = "depart" | "tout-droit" | "legere-gauche" | "legere-droite" | "gauche" | "droite" | "demi-tour" | "arrivee";

export interface Manoeuvre {
  s: number; // distance depuis le départ, en mètres
  position: Position;
  type: TypeManoeuvre;
  rue: string | null; // rue empruntée après la manœuvre
}

export interface Itineraire {
  trace: Position[];
  abscisses: number[]; // distance cumulée à chaque point
  longueur: number;
}

const RAD = Math.PI / 180;

/** Cap de a vers b, en degrés (0 = nord, 90 = est). */
export function cap(a: Position, b: Position): number {
  const [l1, p1] = [a[0] * RAD, a[1] * RAD];
  const [l2, p2] = [b[0] * RAD, b[1] * RAD];
  const y = Math.sin(l2 - l1) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(l2 - l1);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Écart de cap ramené entre -180 et 180 ; positif = vers la droite. */
export const ecartCap = (de: number, vers: number) => ((vers - de + 540) % 360) - 180;

export function itineraire(trace: Position[]): Itineraire {
  // Points en double retirés : ils ne donnent aucun cap.
  const t = trace.filter((p, i) => i === 0 || distanceM(p, trace[i - 1]) > 0.5);
  const abscisses = [0];
  for (let i = 1; i < t.length; i++) abscisses.push(abscisses[i - 1] + distanceM(t[i - 1], t[i]));
  return { trace: t, abscisses, longueur: abscisses[abscisses.length - 1] ?? 0 };
}

/** Point de l'itinéraire à la distance s depuis le départ. */
export function pointA(it: Itineraire, s: number): Position {
  const { trace: t, abscisses: a } = it;
  if (t.length === 0) return [0, 0];
  if (s <= 0) return t[0];
  if (s >= it.longueur) return t[t.length - 1];
  let i = 1;
  while (i < a.length && a[i] < s) i++;
  const d = a[i] - a[i - 1];
  const f = d === 0 ? 0 : (s - a[i - 1]) / d;
  return [t[i - 1][0] + (t[i][0] - t[i - 1][0]) * f, t[i - 1][1] + (t[i][1] - t[i - 1][1]) * f];
}

/** Cap du véhicule à la distance s, lissé sur quelques mètres pour ne pas trembler. */
export const capA = (it: Itineraire, s: number, avance = 12) => cap(pointA(it, Math.max(0, s - avance / 2)), pointA(it, Math.min(it.longueur, s + avance)));

function typeDe(ecart: number): TypeManoeuvre {
  const a = Math.abs(ecart);
  if (a >= 150) return "demi-tour";
  if (a >= 60) return ecart > 0 ? "droite" : "gauche";
  return ecart > 0 ? "legere-droite" : "legere-gauche";
}

/** Virages de l'itinéraire. Un virage regarde 20 m avant et 20 m après le point, pour ignorer les petites courbes. */
export function manoeuvres(it: Itineraire, nomDe: (p: Position) => string | null = () => null, seuilDeg = 35): Manoeuvre[] {
  const candidats: { s: number; ecart: number; position: Position }[] = [];
  for (let i = 1; i < it.trace.length - 1; i++) {
    const s = it.abscisses[i];
    if (s < 15 || it.longueur - s < 15) continue;
    const ecart = ecartCap(cap(pointA(it, s - 20), it.trace[i]), cap(it.trace[i], pointA(it, s + 20)));
    if (Math.abs(ecart) >= seuilDeg) candidats.push({ s, ecart, position: it.trace[i] });
  }
  // Plusieurs points d'un même carrefour : on garde le plus marqué.
  const groupes: typeof candidats = [];
  for (const c of candidats) {
    const dernier = groupes[groupes.length - 1];
    if (dernier && c.s - dernier.s < 25) {
      if (Math.abs(c.ecart) > Math.abs(dernier.ecart)) groupes[groupes.length - 1] = c;
    } else groupes.push(c);
  }
  const resultat: Manoeuvre[] = [{ s: 0, position: it.trace[0], type: "depart", rue: nomDe(pointA(it, 15)) }];
  for (const g of groupes) resultat.push({ s: g.s, position: g.position, type: typeDe(g.ecart), rue: nomDe(pointA(it, g.s + 15)) });
  resultat.push({ s: it.longueur, position: it.trace[it.trace.length - 1], type: "arrivee", rue: null });
  return resultat;
}

/** Projection d'un point sur l'itinéraire, entre sMin et sMax seulement (l'itinéraire peut repasser au même endroit). */
export function projeter(it: Itineraire, p: Position, sMin = 0, sMax = Infinity): { s: number; ecartM: number } {
  const { trace: t, abscisses: a } = it;
  let meilleur = { s: Math.max(0, Math.min(sMin, it.longueur)), ecartM: Infinity };
  const kx = Math.cos(p[1] * RAD) * 111_320, ky = 110_540;
  for (let i = 0; i < t.length - 1; i++) {
    if (a[i + 1] < sMin) continue;
    if (a[i] > sMax) break;
    const ax = (t[i][0] - p[0]) * kx, ay = (t[i][1] - p[1]) * ky;
    const bx = (t[i + 1][0] - p[0]) * kx, by = (t[i + 1][1] - p[1]) * ky;
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const f = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
    const ecart = Math.hypot(ax + dx * f, ay + dy * f);
    const s = a[i] + (a[i + 1] - a[i]) * f;
    if (ecart < meilleur.ecartM - 0.01 && s >= sMin - 1) meilleur = { s, ecartM: ecart };
  }
  return meilleur;
}

/** Position de chaque arrêt sur l'itinéraire, dans l'ordre de la tournée. */
export function abscissesArrets(it: Itineraire, arrets: Position[]): number[] {
  const res: number[] = [];
  let sMin = 0;
  for (const p of arrets) {
    const { s } = projeter(it, p, sMin);
    res.push(s);
    sMin = s;
  }
  return res;
}

export interface EtatNavigation {
  s: number;
  prochaine: Manoeuvre;
  distanceProchaineM: number;
  restantM: number;
  arretSuivant: number | null; // indice dans la liste des arrêts
  distanceArretM: number | null;
  horsItineraire: boolean;
}

export const SEUIL_HORS_ITINERAIRE_M = 40;

const ARRIVEE_M = 25;
const ECART_ARRET_M = 100; // garé, l'agent peut marcher un peu loin du tracé

/** Arrivé à la distance `cible` ? Loin du tracé, non : une rue voisine se projette aussi près de l'arrêt. */
export const arriveA = (cible: number, s: number, ecartM: number) => cible - s < ARRIVEE_M && ecartM < ECART_ARRET_M;

export function etatNavigation(it: Itineraire, liste: Manoeuvre[], arretsS: number[], s: number, ecartM = 0, arretsFaits = 0): EtatNavigation {
  const prochaine = liste.find((m) => m.s > s + 3) ?? liste[liste.length - 1];
  const k = arretsS.findIndex((x, i) => i >= arretsFaits && x >= s - 20);
  return {
    s,
    prochaine,
    distanceProchaineM: Math.max(0, prochaine.s - s),
    restantM: Math.max(0, it.longueur - s),
    arretSuivant: k === -1 ? null : k,
    distanceArretM: k === -1 ? null : Math.max(0, arretsS[k] - s),
    horsItineraire: ecartM > SEUIL_HORS_ITINERAIRE_M,
  };
}

/** Applications GPS du téléphone, au choix de l'agent. */
export const applicationsGps = [
  { id: "google", nom: "Google Maps" },
  { id: "waze", nom: "Waze" },
  { id: "plans", nom: "Plans" },
] as const;
export type ApplicationGps = (typeof applicationsGps)[number]["id"];

/** Lien vers la navigation d'une application, trafic compris. Sans clé ni compte : elle ne reçoit de nous que le lieu de l'arrêt. */
export function lienGps(app: ApplicationGps, [lon, lat]: Position): string {
  const lieu = `${lat},${lon}`;
  if (app === "waze") return `https://waze.com/ul?${new URLSearchParams({ ll: lieu, navigate: "yes" })}`;
  if (app === "plans") return `https://maps.apple.com/directions?${new URLSearchParams({ destination: lieu, mode: "driving" })}`;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: lieu, travelmode: "driving", dir_action: "navigate" })}`;
}

/** Distance dite comme au volant : « 350 m », « 1,2 km », arrondie. */
export function distanceDite(m: number): string {
  if (m < 50) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  if (m < 1000) return `${Math.round(m / 50) * 50} m`;
  return `${(Math.round(m / 100) / 10).toFixed(1).replace(".", ",")} km`;
}

const verbes: Record<TypeManoeuvre, string> = {
  depart: "Partez",
  "tout-droit": "Continuez",
  "legere-gauche": "Serrez à gauche",
  "legere-droite": "Serrez à droite",
  gauche: "Tournez à gauche",
  droite: "Tournez à droite",
  "demi-tour": "Faites demi-tour",
  arrivee: "Arrivée",
};

export function consigne(m: Manoeuvre): string {
  if (m.type === "arrivee") return "Retour au dépôt";
  return m.rue ? `${verbes[m.type]} ${m.type === "depart" ? "par" : "sur"} ${m.rue}` : verbes[m.type];
}
