import { describe, expect, test } from "vitest";
import { analyserDescription } from "../../src/domaine/description-terrain";
import { missionDe, typePrecis } from "../../src/domaine/types-incident";
import { creneauxLibres, premierCreneau, raisonIndisponible, type AgentAvecActivites } from "../../src/domaine/emploi-du-temps";
import { repartir } from "../../src/domaine/distribution";
import { repondre, type Donnees } from "../../src/domaine/assistant";
import type { CandidatTournee } from "../../src/domaine/tournee";

const SAMEDI = "2027-01-02";
const agent = (n: number, o: Partial<AgentAvecActivites> = {}): AgentAvecActivites => ({
  id: `a${n}`, nom: `Agent ${n}`, metier: "Voirie", services: ["voirie"], origine: "synthetique",
  horaires: { jours: [1, 2, 3, 4, 5, 6], debut: "08:00", fin: "16:00" }, activites: [], ...o,
});
const marche = { id: "x", agentId: "a1", titre: "Nettoyage après le marché", jours: [6], date: null, debut: "13:00", fin: "15:00" };

describe("types et missions", () => {
  test("chaque incident a un type précis et une mission courte", () => {
    expect(typePrecis({ description: "Nid-de-poule sur la chaussée", categorie: "voirie" })).toBe("Nid-de-poule");
    expect(typePrecis({ description: "Petite fuite d'eau", categorie: "eau_reseaux" })).toBe("Fuite d'eau");
    expect(missionDe({ description: "Nid-de-poule", categorie: "voirie" })).toBe("Reboucher le nid-de-poule");
    expect(missionDe({ description: "Autre chose", categorie: "nuisances" })).toBe("Trouver l'origine de la gêne");
  });
});

describe("description du vrai problème par l'agent", () => {
  test("une bouche d'égout signalée bouchée est en réalité bancale", () => {
    for (const phrase of ["La bouche d'égout n'est pas bouchée, elle est bancale", "Bouche d'égout signalée bouchée, en réalité bancale"])
      expect(analyserDescription(phrase)).toEqual({ categorie: "eau_reseaux", gravite: 4, description: "Bouche d'égout bancale" });
  });
  test("sans état reconnu, le texte est gardé et la gravité n'est pas touchée", () => {
    expect(analyserDescription("le banc grince")).toEqual({ categorie: "mobilier", gravite: undefined, description: "Le banc grince" });
  });
  test("un mot de sécurité fait monter la gravité", () => {
    expect(analyserDescription("il y a un câble à terre").gravite).toBe(5);
  });
});

describe("emploi du temps", () => {
  test("les activités coupent la journée de travail", () => {
    expect(creneauxLibres(agent(1, { activites: [marche] }), SAMEDI)).toEqual([{ debut: "08:00", fin: "13:00" }, { debut: "15:00", fin: "16:00" }]);
    expect(creneauxLibres(agent(1), "2027-01-03")).toEqual([]);
  });
  test("un événement ponctuel ne compte que son jour", () => {
    const noel = { ...marche, jours: null, date: SAMEDI, debut: "08:00", fin: "16:00", titre: "Montage du marché de Noël" };
    const a = agent(1, { activites: [noel] });
    expect(premierCreneau(a, SAMEDI, { debut: "08:00", fin: "12:00" }, 60)).toBeNull();
    expect(raisonIndisponible(a, SAMEDI)).toContain("Montage du marché de Noël");
    expect(premierCreneau(a, "2027-01-04", { debut: "08:00", fin: "12:00" }, 60)).toEqual({ debut: "08:00", fin: "12:00" });
  });
});

describe("répartition entre agents", () => {
  const c = (id: string, score: number, categorie = "voirie"): CandidatTournee => ({ id, score, categorie, position: [5.44, 43.52], gravite: 3, explication: "", aReverifier: false });
  test("équilibrée : personne n'a deux arrêts de plus qu'un autre, rien n'est perdu", () => {
    const { parts, restants } = repartir([c("1", 9), c("2", 8), c("3", 7), c("4", 6), c("5", 5)], [agent(1), agent(2)], "equilibre", 6);
    expect([...parts.values()].map((x) => x.length).sort()).toEqual([2, 3]);
    expect(restants).toEqual([]);
  });
  test("par métier : un incident sans agent du service reste à distribuer", () => {
    const { parts, restants } = repartir([c("1", 9), c("2", 8, "tags")], [agent(1)], "metier", 6);
    expect(parts.get("a1")!.map((x) => x.id)).toEqual(["1"]);
    expect(restants.map((x) => x.id)).toEqual(["2"]);
  });
  test("le nombre d'arrêts par agent est plafonné", () => {
    expect(repartir([c("1", 9), c("2", 8)], [agent(1)], "equilibre", 1).restants.map((x) => x.id)).toEqual(["2"]);
  });
});

describe("assistant de la mairie (simulé)", () => {
  const inc = (id: string, description: string, statut: string, score = 50) => ({ id, description, categorie: "voirie", gravite: 3, score, statut, aReverifier: false, creeLe: "2026-12-01", resoluLe: null, rue: "Rue Mirabeau" });
  const d: Donnees = {
    maintenant: new Date("2026-12-30T10:00:00"),
    incidents: [inc("1", "Nid-de-poule", "nouveau"), inc("2", "Nid-de-poule", "resolu"), inc("3", "Trottoir défoncé", "nouveau", 70)],
    agents: [agent(1, { activites: [marche] }), agent(2, { horaires: { jours: [1, 2, 3, 4, 5], debut: "08:00", fin: "16:00" } })],
    tournees: [{ id: "t", equipe: "Agent 1", statut: "validee", date: null, arrets: ["1", "2"] }],
    actions: [{ date: "2026-12-29T10:00:00", type: "repare", libelle: "Réparé", description: "Nid-de-poule", incidentId: "2" }],
  };
  test("« Qui est disponible samedi matin ? »", () => {
    const r = repondre("Qui est disponible samedi matin ?", d);
    expect(r.texte).toMatch(/^1 agent disponible/);
    expect(r.lignes[0].libelle).toBe("Agent 1 : 8 h à 12 h");
    expect(r.lignes[1].libelle).toContain("ne travaille pas le samedi");
  });
  test("« Quels nids-de-poule sont encore ouverts ? » ne compte que les ouverts de ce type", () => {
    const r = repondre("Quels nids-de-poule sont encore ouverts ?", d);
    expect(r.lignes.map((l) => l.incidentId)).toEqual(["1"]);
  });
  test("tournées, historique et emploi du temps d'un agent", () => {
    expect(repondre("Où en sont les tournées ?", d).lignes[0].libelle).toBe("Agent 1, en cours : 1 sur 2 arrêts");
    expect(repondre("Combien de réparations cette semaine ?", d).texte).toBe("1 réparation sur 7 jours.");
    expect(repondre("Que fait l'agent 1 samedi ?", d).lignes.some((l) => l.libelle.includes("Nettoyage après le marché"))).toBe(true);
  });
  test("il dit quand il n'a pas l'information", () => {
    for (const q of ["Combien coûte la réparation du nid-de-poule ?", "Quelle est la météo demain ?", "Qui a réparé le nid-de-poule ?", "Un trou avenue Inconnue ?", "Raconte une blague"])
      expect(repondre(q, d).trouve, q).toBe(false);
  });
});
