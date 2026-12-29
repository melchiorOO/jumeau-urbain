// Arbre des organismes : la première règle qui correspond s'applique (section 6.3).
import type { Organismes } from "./fichier-ville";
import { normaliser } from "./categories";

export interface ContexteRoutage {
  categorie: string;
  voie_departementale?: boolean;
  texte?: string;
}

export interface ResultatRoutage {
  organismeId: string;
  organismeNom: string;
  aConfirmer: boolean;
  horsMairie: boolean;
  regleIndex: number | null; // null : organisme par défaut
}

function correspond(si: Record<string, unknown> | undefined, ctx: ContexteRoutage): boolean {
  if (!si) return true;
  return Object.entries(si).every(([cle, valeur]) => {
    if (cle === "mot") return normaliser(ctx.texte ?? "").includes(normaliser(String(valeur)));
    return (ctx as unknown as Record<string, unknown>)[cle] === valeur;
  });
}

/** Remonte l'arbre : un organisme est « de la mairie » si sa racine est la commune. */
export function racine(org: Organismes, id: string): string {
  const parId = new Map(org.organismes.map((o) => [o.id, o]));
  let cur = parId.get(id);
  const vus = new Set<string>();
  while (cur?.parent && !vus.has(cur.id)) {
    vus.add(cur.id);
    cur = parId.get(cur.parent);
  }
  return cur?.id ?? id;
}

export function router(org: Organismes, ctx: ContexteRoutage): ResultatRoutage {
  const idx = org.regles.findIndex((r) => r.categorie === ctx.categorie && correspond(r.si, ctx));
  const regle = idx >= 0 ? org.regles[idx] : null;
  const id = regle?.vers ?? org.par_defaut;
  const o = org.organismes.find((x) => x.id === id);
  const typeRacine = org.organismes.find((x) => x.id === racine(org, id))?.type;
  return {
    organismeId: id,
    organismeNom: o?.nom ?? id,
    aConfirmer: Boolean(regle?.a_confirmer ?? o?.a_confirmer),
    horsMairie: typeRacine !== "commune",
    regleIndex: idx >= 0 ? idx : null,
  };
}
