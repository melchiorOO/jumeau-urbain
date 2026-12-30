// Dates comme on les dit : « aujourd'hui », « hier », « mardi », puis « 12 déc. ». L'heure en « 14 h 05 ».
const UN_JOUR = 86_400_000;
const debutDuJour = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function jourDit(date: Date | string, maintenant: Date = new Date()): string {
  const d = new Date(date);
  const ecart = Math.round((debutDuJour(maintenant) - debutDuJour(d)) / UN_JOUR);
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "hier";
  if (ecart > 1 && ecart < 7) return d.toLocaleDateString("fr-FR", { weekday: "long" });
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", ...(d.getFullYear() !== maintenant.getFullYear() ? { year: "numeric" } : {}) });
}

export function heureDite(date: Date | string): string {
  const d = new Date(date);
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
}

export const quandDit = (date: Date | string, maintenant: Date = new Date()) => `${jourDit(date, maintenant)}, ${heureDite(date)}`;
