# Socle commun : base, serveur, réglages

Ce que tout le monde utilise : base de données, incidents, droits d'accès, réglages, dépendances. Un changement ici touche toutes les zones.

## Les fichiers importants
- `src/config/reglages.ts` : tous les chiffres réglables
- `src/domaine/categories.ts`, `src/domaine/types-incident.ts` : catégories et types
- `src/domaine/score.ts`, `src/domaine/statuts.ts` : priorité et étapes d'un incident
- `src/donnees/schema.ts` : la base ; `src/donnees/demo.ts` : les 5 incidents de démo
- `src/serveur/incidents.ts` : le cœur du serveur ; `src/serveur/vues.ts` : ce que chaque rôle voit
- `src/serveur/api.ts`, `src/client/api.ts` : la forme commune des échanges

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Tout échange a la forme `{ ok, data, erreur, details }`.
- Petite retouche (un réglage, une catégorie) : permise si tu tiens déjà une autre zone, à signaler dans la pull request.
- Gros changement (base, droits, dépendance) : prends la zone socle.

## À ne pas casser
- Jamais modifier une migration existante : `npm run db:generer` en crée une nouvelle.
- Une donnée inventée porte `origine: "synthetique"`.
- Pas de nouvelle dépendance sans en parler à l'équipe.

## Vérifier
```bash
npm run verifier
```
