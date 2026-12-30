# Fiche incident, correction, réparation

La fiche ouverte par l'agent et la mairie, la correction (écrite, dictée ou à la main) et l'écran « Réparer le problème ».

## Les fichiers importants
- `src/composants/fiche/FicheIncident.tsx` : la fiche
- `src/composants/fiche/CorrigerFiche.tsx` : décrire le vrai problème, type, gravité
- `src/composants/fiche/EcranReparer.tsx` : photo et commentaire
- `src/domaine/description-terrain.ts` : analyse de la description par des mots (simulée)
- `src/client/dictee.ts` : la voix du navigateur

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Lecture et actions : `GET` et `PATCH /api/incidents/[id]`.
- Description : `POST /api/incidents/[id]/decrire` avec `{ texte }`, réponse `{ simulee, description, type, gravite }`.
- S'utilise ainsi : `<FicheIncident id onFermer onChange grand />` (`grand` = version agent).

## À ne pas casser
- « Analyse simulée, sans IA » reste affiché tant qu'aucune IA n'est branchée.
- « Santé de la rue » et « Historique » restent repliés.
- Réparé sans photo = « peut-être réparé », à confirmer.

## Vérifier
```bash
npx playwright test agent-telephone -g "sur place"
```
