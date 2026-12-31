import { describe, expect, test } from "vitest";
import { decoderFichier, lireCsv, lireDate, lireDemandes, masquerContacts } from "../../src/domaine/import-demandes";
import { indexerRues, localiser } from "../../src/domaine/localiser";
import { rejouer, regrouper, type DemandeRejouee } from "../../src/domaine/rejeu";
import { distanceM, type Position } from "../../src/domaine/geo";
import { pannesRepetees } from "../../src/domaine/tendances";
import { relevePolice } from "../../src/domaine/categories";
import { classerTexte } from "../../src/domaine/types-incident";

const maintenant = new Date("2027-01-05T10:00:00");

describe("lecture des demandes", () => {
  test("tableau d'Excel : points-virgules, guillemets, retour à la ligne, trié par date", () => {
    const l = lireDemandes('\uFEFFDate;Adresse;Demande;Traité le\r\n04/01/2027;"3; rue Neuve";"Un ""gros"" trou\r\ndangereux";\r\n02/01/2027;1 rue Neuve;Tag;03/01/2027\r\n', maintenant);
    expect(l.map((x) => x.texte)).toEqual(["Tag", 'Un "gros" trou dangereux']);
    expect(l[0].clotureLe).toContain("2027-01-03");
    expect(l[1].adresse).toBe("3; rue Neuve");
  });
  test("virgules et coordonnées", () => {
    expect(lireDemandes("description,latitude,longitude\nTrou,43.5,5.4", maintenant)[0].position).toEqual([5.4, 43.5]);
    expect(lireCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  test("une phrase avec des virgules reste une demande par ligne", () => {
    expect(lireDemandes("Bonjour, il y a un trou, merci\nUn tag", maintenant)).toHaveLength(2);
  });
  test("courriels : objet, date et corps, jamais l'expéditeur", () => {
    const [a, b] = lireDemandes("De : Zoé <zoe@test.example>\nDate : 4 janvier 2027\nObjet : Trou\nDevant chez moi, 06 12 34 56 78\nDe : Max\nObjet : Tag\nSur le mur", maintenant);
    expect(a.texte).toBe("Trou. Devant chez moi, [contact retiré]");
    expect(a.date).toContain("2027-01-04");
    expect(b.texte).toBe("Tag. Sur le mur");
  });
  test("dates : impossibles ou futures refusées", () => {
    expect(lireDate("31/02/2026", maintenant)).toBeNull();
    expect(lireDate("01/06/2027", maintenant)).toBeNull();
    expect(lireDate("n'importe quoi", maintenant)).toBeNull();
    expect(lireDate("2027-01-02T09:30:00", maintenant)).toBe(new Date(2027, 0, 2, 9, 30).toISOString());
  });
  test("contacts masqués, et fichier Windows-1252 lu avec ses accents", () => {
    expect(masquerContacts("a.b@c.fr ou +33 6 12 34 56 78")).toBe("[contact retiré] ou [contact retiré]");
    expect(decoderFichier(new Uint8Array([0x52, 0xe9, 0x70, 0x61, 0x72, 0xe9]).buffer)).toBe("Réparé");
  });
  test("une branche qui menace de tomber est un danger, une menace reste pour la police", () => {
    for (const t of ["Branche cassée qui menace de tomber", "Le mur menace de s'effondrer", "Balcon qui menace ruine"]) expect(relevePolice(t)).toBe(false);
    for (const t of ["Menace de mort", "Un homme me menace", "Menace et mur qui menace de tomber"]) expect(relevePolice(t)).toBe(true);
  });
  test("classement par mots", () => {
    expect(classerTexte("Il y a un trou")?.libelle).toBe("Nid-de-poule");
    expect(classerTexte("Pouvez-vous me rappeler ?")).toBeNull();
  });
});

describe("localisation", () => {
  const index = indexerRues([
    { nom: "Avenue Victor Hugo", coords: [[5.44, 43.52], [5.45, 43.52]] },
    { nom: "Rue Victor", coords: [[5.4, 43.5], [5.41, 43.5]] },
    { nom: "Mairie", coords: [[5.4, 43.5], [5.41, 43.5]] },
  ]);
  test("abréviation, numéro, et nom le plus long", () => {
    const [a, b] = [localiser("12 av. Victor-Hugo", index)!, localiser("40 bis avenue Victor Hugo", index)!];
    expect(a.rue).toBe("Avenue Victor Hugo");
    expect(distanceM([5.44, 43.52], a.position)).toBeCloseTo(60, 0);
    expect(distanceM(a.position, b.position)).toBeGreaterThan(100);
  });
  test("rue inconnue : null, jamais une place inventée", () => {
    expect(localiser("rue Qui N'Existe Pas, mairie", index)).toBeNull();
  });
});

describe("rejeu", () => {
  const d = (lon: number, gravite = 2, type = "Tag", date = "2027-01-01"): DemandeRejouee => ({ position: [lon, 43.52] as Position, categorie: "tags", type, gravite, date });
  test("doublons : même type et même endroit seulement", () => {
    expect(regrouper([d(5.44), d(5.44), d(5.44, 2, "Affiche"), d(5.45)]).map((p) => p.nb)).toEqual([2, 1, 1]);
  });
  test("le danger arrivé en dernier passe en premier, aucun problème n'est perdu", () => {
    const b = rejouer([...Array.from({ length: 13 }, (_, k) => d(5.44 + k * 0.002)), d(5.47, 5, "Câble", "2027-01-02")], 6);
    expect(b).toMatchObject({ demandes: 14, problemes: 14, doublons: 0, dangers: 1, rangDangerArrivee: 14 });
    expect(b.rangDangerMiciud).toBeLessThanOrEqual(6);
  });
  test("liste vide ou sans danger", () => {
    expect(rejouer([])).toMatchObject({ problemes: 0, kmMiciud: 0 });
    expect(rejouer([d(5.44)]).rangDangerMiciud).toBeNull();
  });
});

test("trois demandes closes la même semaine : une réparation, pas une rue à refaire", () => {
  const rep = (id: string, jour: number) => ({ id, categorie: "voirie", tronconId: "t", position: [5.44, 43.52] as Position, resoluLe: `2026-12-${String(jour).padStart(2, "0")}T08:00:00.000Z` });
  expect(pannesRepetees([rep("a", 1), rep("b", 2), rep("c", 4)], maintenant)).toHaveLength(0);
  expect(pannesRepetees([rep("a", 1), rep("b", 10), rep("c", 20)], maintenant)[0].nombre).toBe(3);
});
