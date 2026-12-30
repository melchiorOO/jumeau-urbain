// Une icône pleine par type d'incident (épingles de la carte, listes, fiches), dessinées pour MiCiud sur 24 × 24.
import type { ComponentType } from "react";
import type { LucideProps } from "lucide-react";

/** Même usage qu'une icône lucide (taille, couleur, position), mais en forme pleine. */
function pleine(d: string): ComponentType<LucideProps> {
  return function IconePleine({ size = 24, color = "currentColor", ...reste }: LucideProps) {
    return <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill={color} fillRule="evenodd" {...reste} strokeWidth={0}><path d={d} /></svg>;
  };
}

export const icones: Record<string, ComponentType<LucideProps>> = {
  voirie: pleine("M10 2h4l1.300 4.800H8.700zM8.200 8.800h7.600l1.200 4.400H7zM6.400 15.200h11.200l.9 3.300H21V22H3v-3.500h2.500z"),
  dechets: pleine("M9 1.500h6l1 2.200h5v3H3v-3h5zM4.800 8.300h14.400l-1.100 12.400a2 2 0 0 1-2 1.800H7.900a2 2 0 0 1-2-1.800zM9 11.300v8h1.900v-8zM13.100 11.300v8H15v-8z"),
  tags: pleine("M7.500 2h5v3.500h-5zM7 7h6a3.500 3.500 0 0 1 3.500 3.500V20a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9.500A3.500 3.500 0 0 1 7 7zM10 11.500a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400zM15.500 2.500h2.200v2.200h-2.200zM19.300 1h2.200v2.200h-2.200zM19.300 5h2.200v2.200h-2.200z"),
  eclairage: pleine("M12 1.500a7.300 7.300 0 0 0-4.500 13c.9.700 1.400 1.600 1.400 2.500h6.200c0-.9.500-1.800 1.400-2.500a7.300 7.300 0 0 0-4.500-13zM8.900 18.500h6.200v1.800a2.200 2.200 0 0 1-2.200 2.200h-1.800a2.200 2.200 0 0 1-2.200-2.200z"),
  mobilier: pleine("M3 4h18v3.800H3zM3 9.300h18v3.200H3zM1.500 14.500h21V18h-2v3.500H17V18H7v3.500H3.500V18h-2z"),
  espaces_verts: pleine("M12 1.500 17.500 8H15l4 5h-2.700l4.200 5.500h-7V22.500h-3v-4h-7L7.700 13H5l4-5H6.500z"),
  eau_reseaux: pleine("M12 1.500s7.500 7.800 7.500 13.300a7.500 7.500 0 0 1-15 0C4.500 9.300 12 1.500 12 1.500zM7.300 14.500a4.800 4.800 0 0 0 4.700 5v-2a2.800 2.800 0 0 1-2.700-3z"),
  nuisances: pleine("M6.800 15.500a4.800 4.800 0 0 1-.5-9.600 6.200 6.200 0 0 1 11.700 1.300 4.200 4.200 0 0 1-.5 8.300zM4 17.500h9V20H4zM15 17.500h5V20h-5zM8 21.500h8V24H8z"),
  autre: pleine("M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zM10.500 6h3v7.500h-3zM10.500 15.500h3v3h-3z"),
};
export const iconeDe = (categorie: string) => icones[categorie] ?? icones.autre;
