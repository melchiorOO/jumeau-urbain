# Données de la ville : rues, lieux, organismes

Le « fichier ville » : rues, écoles, arrêts, contour d'Aix, et quel organisme s'occupe de quoi.

## Les fichiers importants
- `scripts/ville/generer.ts` : fabrique le fichier depuis les données ouvertes
- `src/domaine/fichier-ville.ts` : le format, vérifié
- `src/domaine/graphe.ts` : les rues en réseau, pour les trajets
- `src/domaine/routage.ts` : quel organisme pour quel incident
- `src/app/mairie/FicheTroncon.tsx` : la fiche d'une rue

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Les pages lisent `GET /api/ville/[fichier]` (troncons, equipements, arrets, contour…).
- Pour une autre ville : `npm run ville`, puis un fichier `villes/<nom>.ville.zip`.

## À ne pas casser
- Aucun contact ni nom de responsable inventé : laisser vide.
- Les organismes sont des hypothèses, `a_confirmer: true`.
- Sources et licences à jour dans `villes/aix-en-provence/LISEZMOI.md`.

## Vérifier
```bash
npx vitest run
```
