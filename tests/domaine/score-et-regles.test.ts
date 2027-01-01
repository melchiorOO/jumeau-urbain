import { describe, expect, test } from "vitest";
import { calculerScore, compterSignalements } from "../../src/domaine/score";
import { trouverDoublon, dejaSignaleRecemment } from "../../src/domaine/regles-signalement";
import { appliquerMotsSecurite, relevePolice, categorieParMots } from "../../src/domaine/categories";
import { transitionAutorisee, statuts } from "../../src/domaine/statuts";
import { santeTroncon, etatsALaDate, fraicheur } from "../../src/domaine/jumeau";
import { router } from "../../src/domaine/routage";
import type { Organismes } from "../../src/domaine/fichier-ville";
import type { Position } from "../../src/domaine/geo";

describe("score de priorité", () => {
  test("exemple de la mission : gravité 4, 6 signalements, à 50 m d'une école, jour même = 70", () => {
    const r = calculerScore({ gravite: 4, nbSignalements: 6, distanceLieuSensibleM: 50, nomLieuSensible: "une école", joursDepuisSignalement: 0 });
    expect(r.score).toBe(70);
  });
  test("bornes : minimum 0, maximum 100", () => {
    expect(calculerScore({ gravite: 1, nbSignalements: 0, distanceLieuSensibleM: null, joursDepuisSignalement: 0 }).score).toBe(0);
    expect(calculerScore({ gravite: 5, nbSignalements: 50, distanceLieuSensibleM: 0, joursDepuisSignalement: 400 }).score).toBe(100);
    expect(calculerScore({ gravite: 9, nbSignalements: -3, distanceLieuSensibleM: 1000, joursDepuisSignalement: -5 }).score).toBe(50);
  });
  test("l'explication est fidèle au calcul", () => {
    const r = calculerScore({ gravite: 4, nbSignalements: 6, distanceLieuSensibleM: 50, nomLieuSensible: "une école", joursDepuisSignalement: 0 });
    expect(r.explication).toBe("Prioritaire : danger élevé, à 50 m d'une école, 6 signalements");
    const loin = calculerScore({ gravite: 2, nbSignalements: 1, distanceLieuSensibleM: 500, nomLieuSensible: "une école", joursDepuisSignalement: 0 });
    expect(loin.explication).not.toContain("école");
    expect(loin.explication).not.toContain("signalements");
  });
  test("un même navigateur compte au plus 3 fois", () => {
    expect(compterSignalements(["a", "a", "a", "a", "a", "b"])).toBe(4);
  });
});

describe("doublons et règle des 24 h", () => {
  const base: Position = [5.4474, 43.5297];
  const decaler = (m: number): Position => [base[0], base[1] + m / 111_195];
  const inc = (id: string, p: Position, categorie = "voirie", statut = "nouveau") => ({ id, categorie, statut, position: p });
  test("29 m accepté, 31 m refusé, catégorie différente refusée, incident résolu ignoré", () => {
    expect(trouverDoublon("voirie", base, [inc("a", decaler(29))])?.id).toBe("a");
    expect(trouverDoublon("voirie", base, [inc("a", decaler(31))])).toBeNull();
    expect(trouverDoublon("dechets", base, [inc("a", decaler(5))])).toBeNull();
    expect(trouverDoublon("voirie", base, [inc("a", decaler(5), "voirie", "resolu")])).toBeNull();
  });
  test("24 h : bloqué à 23 h, permis à 25 h", () => {
    const now = new Date("2027-01-07T12:00:00Z");
    expect(dejaSignaleRecemment([new Date("2027-01-06T13:00:00Z")], now)).toBe(true);
    expect(dejaSignaleRecemment([new Date("2027-01-06T11:00:00Z")], now)).toBe(false);
  });
});

describe("mots de sécurité et police", () => {
  test("avec et sans accents, majuscules", () => {
    expect(appliquerMotsSecurite(2, "Un CÂBLE pend du poteau").gravite).toBeGreaterThanOrEqual(4);
    expect(appliquerMotsSecurite(2, "un cable pend").gravite).toBeGreaterThanOrEqual(4);
    expect(appliquerMotsSecurite(1, "Plaque d'égout OUVERTE").gravite).toBe(5);
    expect(appliquerMotsSecurite(1, "odeur de gaz").gravite).toBe(5);
  });
  test("câble à terre = danger 5 quelle que soit la formulation", () => {
    expect(appliquerMotsSecurite(3, "cable electrique a terre sur le trottoir").gravite).toBe(5);
    expect(appliquerMotsSecurite(2, "un câble au sol").gravite).toBe(5);
    expect(appliquerMotsSecurite(2, "câble arraché qui pend").gravite).toBe(5);
    // un câble simplement mentionné, sans mise à la terre, ne monte pas au-delà de 4
    expect(appliquerMotsSecurite(2, "cable un peu abîmé en hauteur").gravite).toBe(4);
  });
  test.each([
    ["Le feu tricolore ne marche plus avenue Victor Hugo", 5],
    ["Les feux sont éteints au carrefour, feux rouges hors service", 5],
    ["feu piéton cassé", 5],
    ["La chaussée s'est effondrée avenue Pasteur", 5],
    ["Le mur du parking s'est écroulé", 5],
    ["Un arbre est tombé cette nuit", 5],
    ["Plaque d'égout manquante cours Sextius", 5],
    ["Un arbre menace de tomber avenue Pasteur", 4],
    ["Balcon qui risque de s'effondrer", 4],
    ["Panneau stop arraché avenue Pasteur", 4],
    ["Mon fils est tombé dans un trou rue Mignet", 4],
    ["Ma mère s'est blessée ici", 4],
    ["Marche dangereuse", 4],
  ])("phrase de danger : « %s » vaut au moins %i", (texte, attendue) => {
    expect(appliquerMotsSecurite(1, texte).gravite).toBe(attendue);
  });
  test.each([
    "Lampadaire éteint le soir",
    "La chaussée n'est pas effondrée, juste une fissure",
    "L'arbre ne menace pas de tomber, il faut le tailler",
    "Le feu tricolore est sale",
    "Banc cassé près de l'arrêt",
    "Des feuilles sont tombées sur le trottoir",
    "Panneau de rue tagué",
    "Affiche tombée devant le mur",
    "Plaque de rue effacée",
    "Sacs poubelle sur le trottoir depuis lundi",
  ])("pas de fausse alerte : « %s »", (texte) => {
    expect(appliquerMotsSecurite(1, texte)).toEqual({ gravite: 1, mots: [] });
  });
  test("ne baissent jamais la gravité", () => {
    expect(appliquerMotsSecurite(5, "rien de grave, une fuite minuscule").gravite).toBe(5);
    expect(appliquerMotsSecurite(3, "joli banc").gravite).toBe(3);
  });
  test("police détectée", () => {
    expect(relevePolice("tapage nocturne chez le voisin")).toBe(true);
    expect(relevePolice("trou dans la chaussée")).toBe(false);
  });
  test("catégorie par mots", () => {
    expect(categorieParMots("gros trou sur la chaussée")?.code).toBe("voirie");
    expect(categorieParMots("poubelle qui déborde")?.code).toBe("dechets");
    expect(categorieParMots("bonjour")).toBeNull();
  });
});

describe("statuts", () => {
  test("transitions", () => {
    expect(transitionAutorisee("nouveau", "pris_en_charge")).toBe(true);
    expect(transitionAutorisee("resolu", "pris_en_charge")).toBe(false);
    expect(transitionAutorisee("resolu", "nouveau")).toBe(true);
    for (const s of statuts) expect(transitionAutorisee(s, s)).toBe(true);
  });
});

describe("jumeau", () => {
  const now = new Date("2027-01-07T12:00:00Z");
  test("tronçon sans donnée : non observé, jamais en bon état", () => {
    const s = santeTroncon([], 0, now);
    expect(s.observe).toBe(false);
    expect(s.sante).toBeNull();
  });
  test("pénalités par gravité, bornée à 0", () => {
    expect(santeTroncon([{ statut: "nouveau", gravite: 4, categorie: "voirie" }], 0, now).sante).toBe(70);
    expect(santeTroncon([{ statut: "nouveau", gravite: 5, categorie: "voirie" }, { statut: "nouveau", gravite: 5, categorie: "voirie" }], 0, now).sante).toBe(0);
    expect(santeTroncon([{ statut: "resolu", gravite: 4, categorie: "voirie", resoluLe: "2027-01-01" }], 0, now).sante).toBe(100);
  });
  test("passage seul : observé, 100", () => {
    expect(santeTroncon([], 1, now).sante).toBe(100);
  });
  test("état à une date à partir du journal", () => {
    const ev = [
      { incidentId: "x", type: "signale", date: "2027-01-01T10:00:00Z", statut: "nouveau" as const, gravite: 3 },
      { incidentId: "x", type: "aggrave", date: "2027-01-03T10:00:00Z", statut: "nouveau" as const, gravite: 4 },
      { incidentId: "x", type: "repare", date: "2027-01-05T10:00:00Z", statut: "resolu" as const, gravite: 4 },
    ];
    expect(etatsALaDate(ev, new Date("2026-12-31")).has("x")).toBe(false);
    expect(etatsALaDate(ev, new Date("2027-01-02")).get("x")?.gravite).toBe(3);
    expect(etatsALaDate(ev, new Date("2027-01-04")).get("x")?.gravite).toBe(4);
    expect(etatsALaDate(ev, new Date("2027-01-06")).get("x")?.statut).toBe("resolu");
  });
  test("fraîcheur : à revérifier après 14 jours", () => {
    expect(fraicheur("2027-01-05T12:00:00Z", now).aReverifier).toBe(false);
    expect(fraicheur("2026-12-20T12:00:00Z", now).aReverifier).toBe(true);
    expect(fraicheur("2027-01-05T12:00:00Z", now).texte).toBe("confirmé il y a 2 jours");
  });
});

describe("routage", () => {
  const org: Organismes = {
    organismes: [
      { id: "ville", nom: "Ville", type: "commune", parent: null },
      { id: "ville-voirie", nom: "Voirie", type: "service", parent: "ville" },
      { id: "departement", nom: "Département", type: "departement", parent: null },
      { id: "enedis", nom: "Enedis", type: "reseau", parent: null },
    ],
    regles: [
      { categorie: "voirie", si: { voie_departementale: true }, vers: "departement", a_confirmer: true },
      { categorie: "voirie", vers: "ville-voirie" },
      { categorie: "eau_reseaux", si: { mot: "cable" }, vers: "enedis" },
    ],
    par_defaut: "ville",
  };
  test("la première règle qui correspond s'applique", () => {
    expect(router(org, { categorie: "voirie", voie_departementale: true }).organismeId).toBe("departement");
    expect(router(org, { categorie: "voirie", voie_departementale: false }).organismeId).toBe("ville-voirie");
    expect(router(org, { categorie: "voirie" }).horsMairie).toBe(false);
    expect(router(org, { categorie: "eau_reseaux", texte: "Un CÂBLE à terre" }).organismeId).toBe("enedis");
    expect(router(org, { categorie: "eau_reseaux", texte: "Un CÂBLE à terre" }).horsMairie).toBe(true);
    expect(router(org, { categorie: "tags" }).organismeId).toBe("ville");
  });
});
