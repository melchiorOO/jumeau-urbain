// Assistant de la mairie, version SIMULÉE : des règles reconnaissent la question et lisent les vraies données
// de la plateforme. Aucune IA. Quand la question sort de ce qu'il sait lire, il le dit au lieu de deviner.
import { categories, normaliser } from "./categories";
import { activitesDuJour, creneauxLibres, dateIso, enMinutes, heureLue, jourIso, JOURS, premierCreneau, raisonIndisponible, type AgentAvecActivites, type Creneau } from "./emploi-du-temps";
import { typeCite, typePrecis } from "./types-incident";
import { estOuvert } from "./statuts";

export interface IncidentLu { id: string; description: string; categorie: string; gravite: number; score: number; statut: string; aReverifier: boolean; creeLe: string; resoluLe: string | null; rue: string | null }
export interface TourneeLue { id: string; equipe: string; statut: string; date: string | null; arrets: string[] }
export interface ActionLue { date: string; type: string; libelle: string; description: string; incidentId: string }
export interface Donnees { maintenant: Date; incidents: IncidentLu[]; agents: AgentAvecActivites[]; tournees: TourneeLue[]; actions: ActionLue[] }
export interface Reponse { texte: string; lignes: { libelle: string; incidentId?: string }[]; trouve: boolean }

const UN_JOUR = 86_400_000;
const MAX_LIGNES = 12;
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const inconnu = (texte: string): Reponse => ({ texte, lignes: [], trouve: false });

export const EXEMPLES = ["Qui est disponible samedi matin ?", "Quels nids-de-poule sont encore ouverts ?", "Où en sont les tournées ?"];
const AIDE = "Je n'ai pas cette information. Je peux répondre sur les incidents, les tournées, les agents, leurs emplois du temps et l'historique.";

/** Sujets que la plateforme ne contient pas : mieux vaut le dire que répondre à côté. */
const HORS_DONNEES = /\b(cout\w*|coute\w*|prix|budget\w*|euros?|meteo|temps qu il fait|pluie|telephone|numero|mail|adresse mail|salaires?|absen\w*|conges?|malad\w*|materiel|vehicules?|camions?)\b/;

function dateCitee(t: string, maintenant: Date): { date: string; dit: string } | null {
  const plus = (n: number) => dateIso(new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + n));
  if (/\bapres demain\b/.test(t)) return { date: plus(2), dit: "après-demain" };
  if (/\bdemain\b/.test(t)) return { date: plus(1), dit: "demain" };
  if (/\b(aujourd hui|maintenant|ce matin|cet apres midi)\b/.test(t)) return { date: plus(0), dit: "aujourd'hui" };
  const k = JOURS.findIndex((j) => new RegExp(`\\b${j}s?\\b`).test(t));
  if (k < 0) return null;
  const ecart = (k + 1 - jourIso(dateIso(maintenant)) + 7) % 7;
  const date = plus(ecart);
  return { date, dit: `${JOURS[k]} ${Number(date.slice(8))}/${date.slice(5, 7)}` };
}

function plageCitee(t: string): { plage: Creneau; dit: string } {
  const h = t.match(/\b(\d{1,2}) ?h(?:eures?)?(?: ?(\d{2}))?\b/);
  if (h && Number(h[1]) < 24) {
    const debut = Number(h[1]) * 60 + Number(h[2] ?? 0);
    const texte = `${String(Math.floor(debut / 60)).padStart(2, "0")}:${String(debut % 60).padStart(2, "0")}`;
    const fin = `${String(Math.min(23, Math.floor(debut / 60) + 1)).padStart(2, "0")}:${String(debut % 60).padStart(2, "0")}`;
    return { plage: { debut: texte, fin }, dit: `à ${heureLue(texte)}` };
  }
  if (/\bapres midi\b/.test(t)) return { plage: { debut: "12:00", fin: "18:00" }, dit: "l'après-midi" };
  if (/\bmatin\b/.test(t)) return { plage: { debut: "06:00", fin: "12:00" }, dit: "le matin" };
  if (/\bsoir\b/.test(t)) return { plage: { debut: "18:00", fin: "23:00" }, dit: "le soir" };
  return { plage: { debut: "00:00", fin: "23:59" }, dit: "" };
}

function disponibilites(t: string, d: Donnees): Reponse {
  const jour = dateCitee(t, d.maintenant) ?? { date: dateIso(d.maintenant), dit: "aujourd'hui" };
  const { plage, dit } = plageCitee(t);
  const quand = [jour.dit, dit].filter(Boolean).join(", ");
  const libres = d.agents.map((a) => ({ a, c: premierCreneau(a, jour.date, plage, 30) })).filter((x) => x.c);
  const pris = d.agents.filter((a) => !libres.some((x) => x.a.id === a.id));
  return {
    texte: libres.length ? `${pluriel(libres.length, "agent")} disponible${libres.length > 1 ? "s" : ""} (${quand}).` : `Personne n'est disponible (${quand}).`,
    lignes: [...libres.map(({ a, c }) => ({ libelle: `${a.nom} : ${heureLue(c!.debut)} à ${heureLue(c!.fin)}` })), ...pris.map((a) => ({ libelle: `${a.nom}, non : ${raisonIndisponible(a, jour.date)}` }))],
    trouve: true,
  };
}

function planning(agent: AgentAvecActivites, t: string, d: Donnees): Reponse {
  const jour = dateCitee(t, d.maintenant);
  if (!jour) {
    const l = agent.activites.map((x) => ({ libelle: `${x.titre} : ${x.date ? `le ${x.date.split("-").reverse().join("/")}` : x.jours!.map((j) => JOURS[j - 1]).join(", ")}, ${heureLue(x.debut)} à ${heureLue(x.fin)}` }));
    return { texte: `${agent.nom} travaille ${agent.horaires.jours.map((j) => JOURS[j - 1]).join(", ")}, de ${heureLue(agent.horaires.debut)} à ${heureLue(agent.horaires.fin)}.`, lignes: l, trouve: true };
  }
  const prises = activitesDuJour(agent, jour.date);
  const libres = creneauxLibres(agent, jour.date);
  if (!prises.length && !libres.length) return { texte: `${agent.nom} ne travaille pas (${jour.dit}).`, lignes: [], trouve: true };
  return {
    texte: `${agent.nom}, ${jour.dit} :`,
    lignes: [...prises.map((x) => ({ h: x.debut, libelle: `${heureLue(x.debut)} à ${heureLue(x.fin)} : ${x.titre}` })), ...libres.map((c) => ({ h: c.debut, libelle: `${heureLue(c.debut)} à ${heureLue(c.fin)} : libre` }))].sort((a, b) => enMinutes(a.h) - enMinutes(b.h)).map(({ libelle }) => ({ libelle })),
    trouve: true,
  };
}

function tournees(t: string, d: Donnees): Reponse {
  const actives = d.tournees.filter((x) => ["proposee", "validee", "terminee"].includes(x.statut));
  if (!actives.length) return { texte: "Aucune tournée n'a été distribuée.", lignes: [], trouve: true };
  const parId = new Map(d.incidents.map((i) => [i.id, i]));
  const mots: Record<string, string> = { proposee: "à valider", validee: "en cours", terminee: "terminée" };
  return {
    texte: `${pluriel(actives.length, "tournée")} : ${actives.filter((x) => x.statut === "validee").length} en cours, ${actives.filter((x) => x.statut === "proposee").length} à valider.`,
    lignes: actives.slice(0, MAX_LIGNES).map((x) => ({ libelle: `${x.equipe}, ${mots[x.statut]} : ${x.arrets.filter((id) => parId.get(id)?.statut === "resolu").length} sur ${pluriel(x.arrets.length, "arrêt")}` })),
    trouve: true,
  };
}

function historique(t: string, d: Donnees): Reponse {
  if (/\bqui\b/.test(t)) return inconnu("Je n'ai pas cette information : la plateforme ne garde pas le nom de l'agent qui a fait une action.");
  const depuis = /\bhier\b|\baujourd hui\b/.test(t) ? 1 : /\bsemaine\b/.test(t) ? 7 : /\bmois\b/.test(t) ? 31 : null;
  const type = typeCite(t);
  const limite = depuis === null ? 0 : new Date(d.maintenant.getFullYear(), d.maintenant.getMonth(), d.maintenant.getDate()).getTime() - (depuis - (/\baujourd hui\b/.test(t) ? 1 : 0)) * UN_JOUR;
  const parId = new Map(d.incidents.map((i) => [i.id, i]));
  const seulementRepares = /\brepar/.test(t);
  const l = d.actions.filter((a) => {
    const i = parId.get(a.incidentId);
    return new Date(a.date).getTime() >= limite && (!seulementRepares || a.type === "repare") && (!type || (i && typePrecis(i) === type));
  });
  const periode = depuis === null ? "" : depuis === 1 ? " depuis hier" : depuis === 7 ? " sur 7 jours" : " sur un mois";
  return {
    texte: l.length ? `${pluriel(l.length, seulementRepares ? "réparation" : "action")}${periode}.` : `Aucune ${seulementRepares ? "réparation" : "action"} enregistrée${periode}.`,
    lignes: l.slice(0, MAX_LIGNES).map((a) => ({ libelle: `${new Date(a.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} : ${a.libelle}, ${a.description}`, incidentId: a.incidentId })),
    trouve: true,
  };
}

function incidents(t: string, d: Donnees): Reponse {
  const type = typeCite(t);
  const cat = type ? null : categories.find((c) => new RegExp(`\\b${normaliser(c.court)}\\b`).test(t));
  const rue = t.match(/(?<!en |sur )\b(?:rue|avenue|boulevard|cours|place|allee|chemin|route) (?!est|sont|encore|ouvert)[a-z ]+/)?.[0];
  const ouverts = d.incidents.filter((i) => estOuvert(i.statut));
  let l = ouverts.filter((i) => (!type || typePrecis(i) === type) && (!cat || i.categorie === cat.code));
  let precision = type ? ` « ${type} »` : cat ? ` « ${cat.court} »` : "";
  if (/\b(danger\w*|urgen\w*|grave\w*)\b/.test(t)) { l = l.filter((i) => i.gravite >= 4); precision += " de gravité 4 ou 5"; }
  if (/\bverifier\b|\brevoir\b/.test(t)) { l = l.filter((i) => i.aReverifier || ["a_verifier", "peut_etre_repare"].includes(i.statut)); precision += " à vérifier"; }
  if (rue) {
    const connue = d.incidents.some((i) => i.rue && rue.includes(normaliser(i.rue)));
    if (!connue) return inconnu("Je n'ai aucun incident enregistré à cet endroit.");
    l = l.filter((i) => i.rue && rue.includes(normaliser(i.rue)));
    precision += " à cet endroit";
  }
  l = l.sort((a, b) => b.score - a.score);
  return {
    texte: l.length ? `${pluriel(l.length, "incident")} ouvert${l.length > 1 ? "s" : ""}${precision}.` : `Aucun incident ouvert${precision}.`,
    lignes: l.slice(0, MAX_LIGNES).map((i) => ({ libelle: `${i.description}${i.rue ? `, ${i.rue}` : ""} (priorité ${i.score})`, incidentId: i.id })),
    trouve: true,
  };
}

export function repondre(question: string, d: Donnees): Reponse {
  const t = normaliser(question);
  if (t.length < 3 || HORS_DONNEES.test(t)) return inconnu(AIDE);
  const agent = [...d.agents].sort((a, b) => b.nom.length - a.nom.length).find((a) => new RegExp(`\\b${normaliser(a.nom)}\\b`).test(t));
  if (agent && !/\btournees?\b/.test(t)) return planning(agent, t, d);
  if (/\b(disponibles?|libres?|dispo)\b/.test(t)) return disponibilites(t, d);
  if (/\btournees?\b/.test(t)) return tournees(t, d);
  if (/\b(repare\w*|reparations?|historique|dernieres? actions?)\b/.test(t)) return historique(t, d);
  if (typeCite(t) || /\b(incidents?|ouverts?|signalements?|problemes?|danger\w*|urgen\w*|priorit\w*|verifier)\b/.test(t) || categories.some((c) => new RegExp(`\\b${normaliser(c.court)}\\b`).test(t))) return incidents(t, d);
  if (/\bagents?\b|\bequipes?\b/.test(t)) return { texte: `${pluriel(d.agents.length, "agent")}.`, lignes: d.agents.map((a) => ({ libelle: `${a.nom} : ${a.metier}` })), trouve: true };
  return inconnu(AIDE);
}
