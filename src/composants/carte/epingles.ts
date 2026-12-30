// Épingles des incidents, dans l'esprit des Plans : un rond plein avec une icône blanche par type,
// la couleur dit l'urgence (rouge, orange, vert) et la forme dit le type, jamais la couleur seule.
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { LucideProps } from "lucide-react";
import type { Map as CarteML } from "maplibre-gl";
import { ETAT } from "@/client/couleurs";
import { icones } from "@/composants/icones-categories";

export { icones };

export const niveaux = { danger: ETAT.danger, attention: ETAT.attention, correct: ETAT.correct } as const;
export type Niveau = keyof typeof niveaux;
export const niveauDeGravite = (g: number): Niveau => (g >= 4 ? "danger" : g === 3 ? "attention" : "correct");
export const idEpingle = (categorie: string, niveau: Niveau) => `epingle-${icones[categorie] ? categorie : "autre"}-${niveau}`;

const TAILLE = 72; // pixels de l'image, affichée à 36 px (pixelRatio 2)

function svgEpingle(Icone: ComponentType<LucideProps>, couleur: string) {
  const icone = renderToStaticMarkup(createElement(Icone, { color: "#ffffff", size: 34, strokeWidth: 2.4, x: 19, y: 17 } as LucideProps));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TAILLE}" height="${TAILLE}" viewBox="0 0 ${TAILLE} ${TAILLE}">
    <defs><filter id="o" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#3b2c7d" flood-opacity="0.28"/></filter></defs>
    <circle cx="36" cy="34" r="28" fill="${couleur}" stroke="#ffffff" stroke-width="5" filter="url(#o)"/>
    ${icone}
  </svg>`;
}

function image(svg: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const img = new Image(TAILLE, TAILLE);
    img.onload = () => ok(img);
    img.onerror = ko;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Ajoute à la carte une image par type et par niveau d'urgence (27 images, générées une fois). */
export async function ajouterEpingles(c: CarteML) {
  const taches: Promise<void>[] = [];
  for (const [code, Icone] of Object.entries(icones))
    for (const [niveau, couleur] of Object.entries(niveaux)) {
      const id = idEpingle(code, niveau as Niveau);
      if (c.hasImage(id)) continue;
      taches.push(image(svgEpingle(Icone, couleur)).then((img) => { if (!c.hasImage(id)) c.addImage(id, img, { pixelRatio: 2 }); }));
    }
  await Promise.all(taches);
}
