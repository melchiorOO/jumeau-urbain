// Une icône au trait par type d'incident (épingles de la carte, listes, fiches).
import type { ComponentType } from "react";
import { Construction, Trash2, SprayCan, Lightbulb, Armchair, TreePine, Droplets, Wind, CircleAlert, type LucideProps } from "lucide-react";

export const icones: Record<string, ComponentType<LucideProps>> = {
  voirie: Construction,
  dechets: Trash2,
  tags: SprayCan,
  eclairage: Lightbulb,
  mobilier: Armchair,
  espaces_verts: TreePine,
  eau_reseaux: Droplets,
  nuisances: Wind,
  autre: CircleAlert,
};
export const iconeDe = (categorie: string) => icones[categorie] ?? icones.autre;
