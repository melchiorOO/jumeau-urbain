# Mairie : jumeau, catégories, historique

L'espace de la mairie : menu à cinq onglets, statistiques, incidents par catégorie ou priorité, historique.

## Les fichiers importants
- `src/app/mairie/EspaceMairie.tsx` : menu, carte et panneau ouvert
- `src/app/mairie/PanneauJumeau.tsx` : les statistiques
- `src/app/mairie/CommandesCarte.tsx`, `src/app/mairie/filtres.ts` : 2D/3D et filtres
- `src/app/mairie/PanneauCategories.tsx` : par catégorie ou priorité
- `src/app/mairie/PanneauHistorique.tsx`, `src/app/mairie/CalendrierChaleur.tsx` : l'historique

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Les incidents arrivent par `src/client/useJumeau.ts` (rafraîchis toutes les quelques secondes).
- Un panneau reçoit les incidents en propriété et appelle `onIncident(id)` pour ouvrir une fiche.
- Les onglets Agents et Tournées, et l'assistant, sont d'autres zones.

## À ne pas casser
- Ordre des onglets : Jumeau, Catégories, Agents, Tournées, Historique (toujours en dernier).
- Jumeau = la carte et des statistiques, rien d'autre.

## Vérifier
```bash
npx playwright test mairie
```
