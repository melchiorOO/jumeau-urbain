# Mairie : assistant de discussion

Le bouton « Assistant » de la mairie. Il répond avec les données de la plateforme, par des règles : aucune IA n'est branchée.

## Les fichiers importants
- `src/app/mairie/Assistant.tsx` : la fenêtre de discussion
- `src/domaine/assistant.ts` : comprend la question et écrit la réponse, calcul pur
- `src/serveur/assistant.ts` : rassemble incidents, agents, tournées, historique

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- `POST /api/assistant` avec `{ question }`, réponse `{ texte, lignes: [{ libelle, incidentId? }], trouve }`.
- Pour brancher une vraie IA : garde cette réponse, remplace seulement `src/domaine/assistant.ts` par un appel dans `src/serveur/assistant.ts`.

## À ne pas casser
- Réservé à la mairie.
- Il dit quand il n'a pas l'information ; il n'invente rien.
- « Simulé » reste affiché tant que ce sont des règles.

## Vérifier
```bash
npx vitest run tests/domaine/retours-v2.test.ts
npx playwright test mairie -g assistant
```
