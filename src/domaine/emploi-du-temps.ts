// Emplois du temps des agents : horaires de travail, activités récurrentes et ponctuelles, créneaux libres.
// Les jours suivent la norme ISO : 1 = lundi … 7 = dimanche. Les dates sont « AAAA-MM-JJ », les heures « HH:MM ».

export interface Horaires { jours: number[]; debut: string; fin: string }
export interface Activite {
  id: string;
  agentId: string;
  titre: string;
  jours: number[] | null; // récurrente : chaque semaine, ces jours-là
  date: string | null; // ponctuelle : ce jour-là seulement
  debut: string;
  fin: string;
}
export interface Agent { id: string; nom: string; metier: string; services: string[]; horaires: Horaires; origine: string }
export interface AgentAvecActivites extends Agent { activites: Activite[] }
export interface Creneau { debut: string; fin: string }

export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"] as const;

export const enMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
export const enHeure = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** « 08:00 » → « 8 h », « 08:30 » → « 8 h 30 ». */
export const heureLue = (h: string) => `${Number(h.slice(0, 2))} h${h.slice(3, 5) === "00" ? "" : ` ${h.slice(3, 5)}`}`;

/** Date locale en « AAAA-MM-JJ ». */
export const dateIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const jourIso = (date: string) => new Date(`${date}T12:00:00`).getDay() || 7;

export function activitesDuJour(a: AgentAvecActivites, date: string): Activite[] {
  const j = jourIso(date);
  return a.activites.filter((x) => (x.date ? x.date === date : x.jours?.includes(j))).sort((x, y) => x.debut.localeCompare(y.debut));
}

/** Heures de travail du jour moins les activités prévues. Liste vide : l'agent ne travaille pas ou est pris. */
export function creneauxLibres(a: AgentAvecActivites, date: string): Creneau[] {
  if (!a.horaires.jours.includes(jourIso(date))) return [];
  const fin = enMinutes(a.horaires.fin);
  let curseur = enMinutes(a.horaires.debut);
  const libres: Creneau[] = [];
  for (const x of activitesDuJour(a, date)) {
    const d = Math.min(enMinutes(x.debut), fin);
    if (d > curseur) libres.push({ debut: enHeure(curseur), fin: enHeure(d) });
    curseur = Math.max(curseur, enMinutes(x.fin));
  }
  if (fin > curseur) libres.push({ debut: enHeure(curseur), fin: enHeure(fin) });
  return libres;
}

/** Premier créneau libre d'au moins `dureeMin` minutes dans la plage demandée. */
export function premierCreneau(a: AgentAvecActivites, date: string, plage: Creneau, dureeMin: number): Creneau | null {
  for (const c of creneauxLibres(a, date)) {
    const debut = Math.max(enMinutes(c.debut), enMinutes(plage.debut));
    const fin = Math.min(enMinutes(c.fin), enMinutes(plage.fin));
    if (fin - debut >= dureeMin) return { debut: enHeure(debut), fin: enHeure(fin) };
  }
  return null;
}

/** Pourquoi un agent n'est pas disponible, en quelques mots. */
export function raisonIndisponible(a: AgentAvecActivites, date: string): string {
  if (!a.horaires.jours.includes(jourIso(date))) return `ne travaille pas le ${JOURS[jourIso(date) - 1]}`;
  const prises = activitesDuJour(a, date);
  return prises.length ? prises.map((x) => `${x.titre}, ${heureLue(x.debut)} à ${heureLue(x.fin)}`).join(" ; ") : "hors de ses horaires";
}
