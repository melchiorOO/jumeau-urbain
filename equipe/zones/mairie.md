# Mairie : ce matin, demandes, à refaire, preuves

L'espace de la mairie. Promesse : quoi réparer d'abord, dans quel ordre, et pourquoi.

## Les fichiers importants
- `src/app/mairie/EspaceMairie.tsx` : menu, carte et panneau ouvert
- `src/app/mairie/PanneauMatin.tsx`, `src/serveur/matin.ts` : la liste du matin
- `src/app/mairie/ImportDemandes.tsx`, `src/domaine/import-demandes.ts`, `src/serveur/demandes.ts` : import d'un tableau ou de courriels
- `src/domaine/localiser.ts` : place une adresse dans les rues, sans service extérieur
- `src/app/mairie/PanneauRefaire.tsx` : rues réparées sans cesse (calcul dans `src/domaine/tendances.ts`)
- `src/app/mairie/PanneauPreuves.tsx`, `src/domaine/rejeu.ts`, `scripts/rejeu-paris.ts` : le rejeu
- `src/app/mairie/PanneauHistorique.tsx`, `src/app/mairie/CalendrierChaleur.tsx` : l'historique

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Les incidents arrivent par `src/client/useJumeau.ts` (rafraîchis toutes les quelques secondes).
- Un panneau reçoit les incidents en propriété et appelle `onIncident(id)` pour ouvrir une fiche.
- `POST /api/demandes/apercu` n'enregistre rien ; `POST /api/demandes` ajoute, par paquets de 25.

## À ne pas casser
- Ordre des onglets : Ce matin, Demandes, Tournées, À refaire, Preuves, Historique (toujours en dernier).
- Importer deux fois le même fichier n'ajoute rien la seconde fois.
- « Preuves » dit toujours ce que le calcul ne prouve pas.

## Vérifier
```bash
npx vitest run tests/domaine/import-et-rejeu.test.ts tests/serveur/demandes.test.ts
npx playwright test mairie
```
