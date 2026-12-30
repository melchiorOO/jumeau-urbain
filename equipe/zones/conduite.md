# Conduite : navigation façon Waze

La vue véhicule : carte inclinée, prochain virage, arrivée à chaque arrêt.

## Les fichiers importants
- `src/app/agent/conduite/ModeConduite.tsx` : l'écran
- `src/app/agent/conduite/CarteConduite.tsx` : la carte qui tourne
- `src/app/agent/conduite/useConduite.ts` : la position, réelle ou simulée
- `src/domaine/navigation.ts` : virages et consignes, calcul pur

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Reçoit la tournée validée et les incidents de la zone agent.
- Prévient la zone agent quand on arrive, quand une tâche est faite, quand on quitte.

## À ne pas casser
- La distance avant le prochain virage reste ; aucun autre kilomètre ni durée.
- « Simulé » doit rester écrit quand la position est simulée.

## Vérifier
```bash
npx playwright test navigation-telephone   # 3 minutes : la conduite est en temps réel
npx vitest run tests/domaine/navigation.test.ts
```
