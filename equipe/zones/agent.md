# Agent : service, tournée, tâches

L'écran du téléphone de l'agent : « Start My Shift », la carte, sa tournée, le brief, les tâches à valider, la question au passage.

## Les fichiers importants
- `src/app/agent/EspaceAgent.tsx` : assemble l'écran, décide quel volet est ouvert
- `src/app/agent/DebutService.tsx` : la page de démarrage
- `src/app/agent/DockAgent.tsx` : le menu du bas
- `src/app/agent/MaTournee.tsx`, `src/app/agent/BriefMission.tsx`, `src/app/agent/TachesTournee.tsx` : la tournée
- `src/app/agent/CarteQuestion.tsx`, `src/app/agent/ToujoursLa.tsx` : « Toujours là » / « Plus là »

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Tournée du jour : `GET /api/tournee-du-jour?agent=…`.
- Tâches : `src/client/tournee.ts` (`validerTache`, `terminerTournee`).
- Réponse au passage : `POST /api/passages`, gardée hors réseau par la file d'attente.
- La fiche ouverte sur place vient de la zone fiche.

## À ne pas casser
- Un arrêt n'affiche que son titre : ni distance, ni durée.
- La fiche ne s'ouvre qu'une fois l'agent sur place.
- Une tâche non faite reste ouverte.
- Aucun message après la réponse au passage.

## Vérifier
```bash
npx playwright test agent-telephone
```
