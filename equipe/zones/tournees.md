# Mairie : agents, emplois du temps, tournées

L'arbre des agents, leurs emplois du temps, la distribution des tournées et leur tableau de bord.

## Les fichiers importants
- `src/app/mairie/PanneauAgents.tsx`, `src/app/mairie/FicheAgent.tsx`, `src/app/mairie/FormulaireActivite.tsx` : l'onglet Agents
- `src/app/mairie/PanneauTournees.tsx`, `src/app/mairie/TableauTournees.tsx`, `src/app/mairie/ReglagesDistribution.tsx` : l'onglet Tournées
- `src/composants/EditeurTournee.tsx` : relire et modifier une tournée
- `src/domaine/emploi-du-temps.ts` : qui est libre, quand
- `src/domaine/distribution.ts` : quel incident va à quel agent
- `src/domaine/tournee.ts` : l'ordre des arrêts

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Agents : `GET /api/agents`, `PATCH /api/agents/[id]`, `POST` et `DELETE /api/agents/[id]/activites`.
- Distribuer : `POST /api/tournees/distribuer` avec `{ jour, agentIds }` (`null` = tous).
- Une tournée : `PATCH /api/tournees/[id]` (valider, refuser, tache, terminer…).
- La zone agent lit ces tournées : préviens-la si tu changes le type `Tournee`.

## À ne pas casser
- Les agents de démo restent « Agent 1 » à « Agent 6 » : aucun nom réel.
- Le local de départ est provisoire et doit être annoncé comme tel.
- Une activité a des jours ou une date, jamais les deux.

## Vérifier
```bash
npx vitest run tests/domaine/retours-v2.test.ts tests/domaine/tournee.test.ts
npx playwright test mairie -g "agents|tournées|tâches"
```
