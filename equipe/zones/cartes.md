# Cartes : fond, couleurs, épingles

Les cartes MapLibre : limites de la commune, palette, épingles, chaleur, tracé des tournées.

## Les fichiers importants
- `src/composants/carte/themes.ts` : toutes les couleurs (« vif », « nuit », « contraste »)
- `src/composants/carte/commune.ts` : cache tout ce qui est hors de la commune
- `src/composants/carte/CarteJumeau.tsx` : la carte de la mairie et de l'agent
- `src/composants/carte/CartePosition.tsx` : la petite carte de l'habitant
- `src/composants/carte/epingles.ts`, `src/composants/icones-categories.tsx` : les épingles

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Les écrans passent des propriétés à `CarteJumeau` (`PropsCarte`) et ne touchent pas à MapLibre.
- La carte de conduite est dans la zone conduite, mais utilise `habillerFond` d'ici.

## À ne pas casser
- Seule Aix-en-Provence est visible, noms de lieux compris.
- Le style est peint avant la création de la carte, sinon tout se charge deux fois.
- La mention OpenStreetMap est obligatoire (licence).

## Vérifier
```bash
npm run dev   # puis /mairie et /mairie?theme=nuit
```
