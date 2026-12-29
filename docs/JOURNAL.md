# Journal de construction de la V1

Une ligne par étape importante. La plus récente en bas.

## Nuit du 29 au 30 décembre 2026
- 22 h 25 : début. Dossier `jumeau-urbain/`, Git local, mission copiée (`MISSION_NUIT_V1.md`).
- 22 h 31 : fichier ville d'Aix généré depuis les données ouvertes (11 722 tronçons, 173 écoles, 92 équipements sportifs, 817 arrêts GTFS, 263 ralentisseurs).
- 22 h 35 : calculs du domaine (score, doublons, 24 h, santé, statuts, routage, tournée) et 25 tests verts.
- 22 h 50 : lot 0, socle Next.js 16 + PGlite + Drizzle, thème, trois rôles, codes, premier build vert.
- 22 h 55 : lot 1, parcours habitant (3 étapes, photo d'exemple, EXIF, brouillon hors ligne, confirmation « On a compris », suivi par code). Lot 3 : routes API, doublons 30 m, règle des 24 h, routage par organisme.
- 23 h 02 : lot 2, carte du jumeau mairie : rues colorées par santé (« non observé » en gris), incidents, chaleur pondérée par la gravité, pics 3D (cumuls ≥ 0,5), zones 50 m, fiche rue avec le détail du calcul, fiche incident avec historique du lieu. Curseur de temps 6 mois + projection 7/30 jours en zone « estimation ».
- 23 h 02 : lot 4, Décider : tournée proposée (8 arrêts, 11,9 km au lieu de 23,2 km en allers-retours, danger 5 hors tournée), modifiable (monter, descendre, retirer, ajouter, recalcul), validée ou refusée, chaque geste gardé dans `decisions`. Cette semaine : aggravations estimées (≥ 3 observations). Cette année : réfections (≥ 3 réparations en 6 mois à 50 m), énergie (hypothèses). 33 tests verts, build vert, captures vérifiées à 1440 et 390 px.
