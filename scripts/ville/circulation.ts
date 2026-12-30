// Limitation de vitesse et accès d'une rue, d'après ses étiquettes OpenStreetMap. Inconnu : rien n'est écrit.
const ZONES: Record<string, number> = { urban: 50, zone30: 30, "30": 30, "20": 20, living_street: 20, rural: 80, motorway: 130 };

const nombre = (v: string | undefined) => {
  if (!v) return undefined;
  if (/^\d+$/.test(v)) return Number(v);
  return ZONES[v.replace(/^FR[:;]/, "")];
};

export function circulation(t: Record<string, string>): { vitesse_max_kmh?: number; acces_restreint?: true } {
  const v = nombre(t.maxspeed) ?? nombre(t["zone:maxspeed"]) ?? nombre(t["source:maxspeed"]);
  // La règle la plus précise l'emporte : motor_vehicle, puis vehicle, puis access.
  const acces = t.motor_vehicle ?? t.vehicle ?? t.access;
  return { ...(v ? { vitesse_max_kmh: v } : {}), ...(acces === "no" || acces === "private" ? { acces_restreint: true as const } : {}) };
}
