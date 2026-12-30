# Habitant : signaler et suivre

L'habitant photographie un problème, place le repère, glisse pour envoyer, puis suit la réparation avec un lien.

## Les fichiers importants
- `src/app/signaler/Signaler.tsx` : le parcours en 3 étapes (photo, lieu, confirmation)
- `src/app/signaler/MasquerZone.tsx` : masquer une plaque à la main
- `src/app/suivi/[code]/Suivi.tsx` : la page de suivi
- `src/client/floutage.ts` : floute les visages sur le téléphone, avant tout envoi
- `src/domaine/regles-signalement.ts` : doublon à 30 m, règle des 24 h, mots de sécurité

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Envoi : `POST /api/signalements` (photo déjà floutée, texte, position). Confirmation : `PATCH /api/signalements/[id]`.
- Suivi : `GET /api/suivi/[code]`.
- Emprunte `CartePosition` (zone cartes) et `BoutonGlisser` (zone design).

## À ne pas casser
- L'habitant ne voit jamais la gravité, le score, ni les données d'un autre.
- Si le floutage échoue, aucune photo ne part vers l'IA.
- Un glissement incomplet n'envoie rien ; l'équivalent au clavier doit rester.

## Vérifier
```bash
npx playwright test habitant-et-regles
```
