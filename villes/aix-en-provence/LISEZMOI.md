# Aix-en-Provence : fichier ville

Généré le 2026-12-29 par `npm run ville`. Format 1.0.

## Contenu
- 11722 tronçons de rue (dont 2827 dans la zone de démo)
- 173 écoles, 92 équipements sportifs, 5 hôpitaux, 13 mairies, 415 lampadaires
- 817 arrêts de transport
- 263 ralentisseurs et passages surélevés

## Sources et licences
- geo.api.gouv.fr (identité, contour), récupéré le 2026-12-29. Licence : Licence Ouverte 2.0.
- OpenStreetMap via Overpass (rues, ralentisseurs, lampadaires, équipements en repli), récupéré le 2026-12-29. Licence : ODbL, © les contributeurs d'OpenStreetMap.
- Annuaire de l'éducation (data.education.gouv.fr), récupéré le 2026-12-29. Licence : Licence Ouverte 2.0.
- Data ES, équipements sportifs (ministère des Sports), récupéré le 2026-12-29. Licence : Licence Ouverte 2.0.
- GTFS « GTFS AIXENBUS » (Réseaux urbains de la Métropole Aix-Marseille-Provence), récupéré le 2026-12-29. Licence : Licence ouverte (voir la page du jeu de données).

Données OpenStreetMap © les contributeurs d'OpenStreetMap, sous licence ODbL.

## Manques connus
- Hôpitaux : FINESS non intégré dans cette version, positions tirées d'OpenStreetMap.
- Rues : voies de service, chemins et pistes non chargés (seulement les voies circulées et piétonnes).
- Sens uniques, limitations de vitesse et voies privées : repris d'OpenStreetMap, non vérifiés sur place. Limitation absente quand elle est inconnue.

## À compléter par la ville
- `organismes.json` : contacts laissés vides exprès. Les règles de répartition entre la commune, l'intercommunalité et le département sont des **hypothèses** (`a_confirmer: true`).
