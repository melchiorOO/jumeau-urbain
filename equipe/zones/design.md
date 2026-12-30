# Design : couleurs, boutons, animations

Ce qui donne le même style à toutes les pages : couleurs, police, boutons, bouton à glisser, animations.

## Les fichiers importants
- `src/app/globals.css` : couleurs, boutons (`bouton-principal`…), champs, arbre des agents
- `src/app/mouvement.css` : durées, courbes, animations
- `src/composants/mouvement/BoutonGlisser.tsx` : le bouton à glisser
- `src/composants/mouvement/Segments.tsx` : les sélecteurs à pastille
- `src/composants/EnTete.tsx` : le bandeau du haut

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Les autres zones utilisent les classes et composants d'ici : garde les mêmes noms et propriétés, ou préviens-les.

## À ne pas casser
- Texte lisible (contraste AA), boutons d'au moins 44 px.
- `BoutonGlisser` garde son équivalent clavier et lecteur d'écran.
- « Réduire les animations » coupe tout mouvement.

## Vérifier
```bash
npx playwright test   # le design touche toutes les pages
```
