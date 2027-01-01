// Un tableau d'exemple, comme une mairie pourrait en exporter : rues réelles, demandes INVENTÉES, dates récentes.
import { generateur } from "../domaine/alea";

const JOUR = 86_400_000;
const NB_LIEUX = 90;
const NB_RUES = 45;
const modeles: { textes: string[]; poids: number }[] = [
  { poids: 6, textes: ["Encombrants sur le trottoir", "Dépôt sauvage depuis plusieurs jours", "Des sacs poubelle devant chez moi"] },
  { poids: 5, textes: ["Il y a un trou dans la chaussée", "Nid de poule, attention aux vélos", "Gros trou sur la route"] },
  { poids: 4, textes: ["Tag sur le mur", "Graffiti à nettoyer"] },
  { poids: 3, textes: ["Lampadaire éteint le soir", "Le lampadaire ne marche plus"] },
  { poids: 2, textes: ["Banc cassé", "Le banc est abîmé"] },
  { poids: 2, textes: ["Trottoir défoncé, une poussette ne passe pas", "Trottoir abîmé"] },
  { poids: 2, textes: ["Haie qui déborde sur le passage", "La haie cache le panneau"] },
  { poids: 1, textes: ["Branche cassée qui menace de tomber, dangereux", "Grosse branche, c'est dangereux"] },
  { poids: 1, textes: ["Trou profond, une personne a fait une chute", "Trou profond devant le portail"] },
  { poids: 1, textes: ["Bonjour, pouvez-vous me rappeler ?", "Toujours pas de réponse à mon courrier"] },
];

const jourFr = (t: number) => new Date(t).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });

export function exempleDemandes(troncons: { nom: string | null; longueurM: number; zone: boolean }[], maintenant = new Date()): string {
  const rng = generateur(2027);
  const longueurs = new Map<string, number>();
  for (const t of troncons) if (t.zone && t.nom?.includes(" ")) longueurs.set(t.nom, (longueurs.get(t.nom) ?? 0) + t.longueurM);
  const noms = [...longueurs].filter(([, l]) => l > 150).map(([nom]) => nom).sort();
  const rues = Array.from({ length: Math.min(NB_RUES, noms.length) }, () => rng.choix(noms));
  const urne = modeles.flatMap((m) => Array.from({ length: m.poids }, () => m));
  const lignes: { t: number; adresse: string; texte: string; cloture: number | null }[] = [];
  for (let k = 0; k < NB_LIEUX; k++) {
    const m = rng.choix(urne);
    const adresse = `${rng.entier(1, 40)} ${rng.choix(rues)}`;
    const t = maintenant.getTime() - rng.entier(1, 12) * JOUR;
    const fois = rng.nombre() < 0.35 ? rng.entier(2, 5) : 1;
    for (let n = 0; n < fois; n++) lignes.push({ t: Math.min(maintenant.getTime(), t + n * JOUR), adresse, texte: rng.choix(m.textes), cloture: null });
  }
  // Deux rues rebouchées encore et encore : de quoi se demander s'il ne faut pas refaire.
  for (const [rue, jours] of [[rues[0], [160, 120, 75, 30]], [rues[1], [140, 80, 40]]] as [string, number[]][])
    for (const j of jours) lignes.push({ t: maintenant.getTime() - (j + 6) * JOUR, adresse: `12 ${rue}`, texte: "Nid de poule rebouché, il est revenu", cloture: maintenant.getTime() - j * JOUR });
  lignes.sort((a, b) => a.t - b.t);
  return ["Date;Adresse;Demande;Traité le", ...lignes.map((l) => [jourFr(l.t), l.adresse, l.texte, l.cloture ? jourFr(l.cloture) : ""].map((c) => (/[;"\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(";"))].join("\n");
}
