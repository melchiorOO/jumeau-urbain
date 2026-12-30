// Petits calculs géographiques. Précision suffisante à l'échelle d'une ville (quelques mètres).
export type Position = [number, number]; // [longitude, latitude]

const RAYON_TERRE_M = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Distance en mètres entre deux points (formule de haversine). */
export function distanceM(a: Position, b: Position): number {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Projection locale en mètres autour d'une latitude : suffisante pour les distances courtes. */
function versMetres(p: Position, latRef: number): [number, number] {
  return [rad(p[0]) * RAYON_TERRE_M * Math.cos(rad(latRef)), rad(p[1]) * RAYON_TERRE_M];
}

/** Distance en mètres d'un point à un segment [a, b]. */
export function distancePointSegmentM(p: Position, a: Position, b: Position): number {
  const lat = p[1];
  const [px, py] = versMetres(p, lat);
  const [ax, ay] = versMetres(a, lat);
  const [bx, by] = versMetres(b, lat);
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Distance en mètres d'un point à une ligne brisée. */
export function distancePointLigneM(p: Position, ligne: Position[]): number {
  let min = Infinity;
  for (let i = 0; i < ligne.length - 1; i++) min = Math.min(min, distancePointSegmentM(p, ligne[i], ligne[i + 1]));
  return min;
}

/** Point d'une ligne brisée le plus proche de `p` : distance, fraction de la longueur (0 à 1), position, segment touché. */
export function projeterSurLigne(p: Position, ligne: Position[]): { distanceM: number; f: number; point: Position; segment: number } {
  const [px, py] = versMetres(p, p[1]);
  let best = { distanceM: Infinity, s: 0, point: ligne[0], segment: 0 };
  let total = 0;
  for (let i = 0; i < ligne.length - 1; i++) {
    const [ax, ay] = versMetres(ligne[i], p[1]);
    const [bx, by] = versMetres(ligne[i + 1], p[1]);
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    const longueur = distanceM(ligne[i], ligne[i + 1]);
    if (d < best.distanceM) best = { distanceM: d, s: total + t * longueur, point: [ligne[i][0] + (ligne[i + 1][0] - ligne[i][0]) * t, ligne[i][1] + (ligne[i + 1][1] - ligne[i][1]) * t], segment: i };
    total += longueur;
  }
  return { distanceM: best.distanceM, f: total === 0 ? 0 : Math.min(1, best.s / total), point: best.point, segment: best.segment };
}

export function longueurLigneM(ligne: Position[]): number {
  let l = 0;
  for (let i = 0; i < ligne.length - 1; i++) l += distanceM(ligne[i], ligne[i + 1]);
  return l;
}

/** Point situé à une fraction t (0 à 1) de la longueur d'une ligne. */
export function pointSurLigne(ligne: Position[], t: number): Position {
  const total = longueurLigneM(ligne);
  let cible = total * Math.max(0, Math.min(1, t));
  for (let i = 0; i < ligne.length - 1; i++) {
    const d = distanceM(ligne[i], ligne[i + 1]);
    if (cible <= d || i === ligne.length - 2) {
      const f = d === 0 ? 0 : Math.min(1, cible / d);
      return [ligne[i][0] + (ligne[i + 1][0] - ligne[i][0]) * f, ligne[i][1] + (ligne[i + 1][1] - ligne[i][1]) * f];
    }
    cible -= d;
  }
  return ligne[ligne.length - 1];
}

/** Le point est-il dans un polygone (anneaux GeoJSON) ? Lancer de rayon. */
function dansAnneau(p: Position, anneau: Position[]): boolean {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i];
    const [xj, yj] = anneau[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

export function dansPolygone(p: Position, geometrie: { type: string; coordinates: unknown }): boolean {
  const polys = (geometrie.type === "Polygon" ? [geometrie.coordinates] : geometrie.coordinates) as Position[][][];
  return polys.some((anneaux) => dansAnneau(p, anneaux[0]) && !anneaux.slice(1).some((trou) => dansAnneau(p, trou)));
}

export function dansEmprise(p: Position, e: [number, number, number, number]): boolean {
  return p[0] >= e[0] && p[0] <= e[2] && p[1] >= e[1] && p[1] <= e[3];
}
