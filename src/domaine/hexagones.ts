// Pics 3D : danger cumulé par hexagone (section 5.5). Calcul pur, sans dépendance à la carte.
import type { Position } from "./geo";

export interface PointPondere {
  position: Position;
  poids: number;
}

const M_PAR_DEG_LAT = 111_320;

/** Regroupe des points en hexagones d'environ `rayonM` mètres et renvoie les polygones avec leur total. */
export function hexagones(points: PointPondere[], rayonM = 70): { polygone: Position[]; total: number; nb: number; centre: Position }[] {
  if (points.length === 0) return [];
  const lat0 = points[0].position[1];
  const mParDegLon = M_PAR_DEG_LAT * Math.cos((lat0 * Math.PI) / 180);
  const r = rayonM;
  const w = Math.sqrt(3) * r; // hexagones à pointe en haut
  const h = 1.5 * r;
  const cases = new Map<string, { total: number; nb: number; cx: number; cy: number }>();
  for (const p of points) {
    const x = p.position[0] * mParDegLon;
    const y = p.position[1] * M_PAR_DEG_LAT;
    // Coordonnées axiales puis arrondi cubique : le centre d'hexagone le plus proche.
    const q = ((Math.sqrt(3) / 3) * x - (1 / 3) * y) / r;
    const rr = ((2 / 3) * y) / r;
    const cy = -q - rr;
    let cx = q, cz = rr;
    let rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
    const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz;
    else if (dy > dz) ry = -rx - rz;
    else rz = -rx - ry;
    cx = rx;
    cz = rz;
    const cle = `${cx}:${cz}`;
    const c = cases.get(cle) ?? { total: 0, nb: 0, cx: w * (cx + cz / 2), cy: h * cz };
    c.total += p.poids;
    c.nb++;
    cases.set(cle, c);
  }
  const res: { polygone: Position[]; total: number; nb: number; centre: Position }[] = [];
  for (const c of cases.values()) {
    const poly: Position[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k - 30);
      // Légère marge (0,9) : les colonnes restent séparées à l'écran.
      poly.push([(c.cx + 0.9 * r * Math.cos(a)) / mParDegLon, (c.cy + 0.9 * r * Math.sin(a)) / M_PAR_DEG_LAT]);
    }
    poly.push(poly[0]);
    res.push({ polygone: poly, total: c.total, nb: c.nb, centre: [c.cx / mParDegLon, c.cy / M_PAR_DEG_LAT] });
  }
  return res;
}

/** Poids d'un incident dans la carte de chaleur et les pics : la gravité compte plus que le nombre. */
export function poidsDanger(gravite: number, procheLieuSensible: boolean): number {
  const base = [0, 0.15, 0.3, 0.55, 0.85, 1][Math.max(1, Math.min(5, gravite))];
  return Math.min(1, base * (procheLieuSensible ? 1.35 : 1));
}
