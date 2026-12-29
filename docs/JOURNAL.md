# Journal de construction de la V1

Une ligne par étape importante. La plus récente en bas.

## Nuit du 29 au 30 décembre 2026
- 22 h 25 : début. Dossier `jumeau-urbain/`, Git local, mission copiée (`MISSION_NUIT_V1.md`).
- 22 h 31 : fichier ville d'Aix généré depuis les données ouvertes (11 722 tronçons, 173 écoles, 92 équipements sportifs, 817 arrêts GTFS, 263 ralentisseurs).
- 22 h 35 : calculs du domaine (score, doublons, 24 h, santé, statuts, routage, tournée) et 25 tests verts.
- 22 h 50 : lot 0, socle Next.js 16 + PGlite + Drizzle, thème, trois rôles, codes, premier build vert.
- 22 h 55 : lot 3, parcours habitant (3 étapes, photo d'exemple, EXIF, brouillon hors ligne, confirmation « On a compris », suivi par code). Routes API, doublons 30 m, règle des 24 h, routage par organisme.
- 23 h 02 : lot 2, carte du jumeau mairie : rues colorées par santé (« non observé » en gris), incidents, chaleur pondérée par la gravité, pics 3D (cumuls ≥ 0,5), zones 50 m, fiche rue avec le détail du calcul, fiche incident avec historique du lieu. Curseur de temps 6 mois + projection 7/30 jours en zone « estimation ».
- 23 h 02 : lot 4, Décider : tournée proposée (8 arrêts, 11,9 km au lieu de 23,2 km en allers-retours, danger 5 hors tournée), modifiable (monter, descendre, retirer, ajouter, recalcul), validée ou refusée, chaque geste gardé dans `decisions`. Cette semaine : aggravations estimées (≥ 3 observations). Cette année : réfections (≥ 3 réparations en 6 mois à 50 m), énergie (hypothèses). 33 tests verts, build vert, captures vérifiées à 1440 et 390 px.
- 23 h 50 : lot 5, espace agent sur téléphone (ma tournée, autour de moi à 500 m, carte, « Toujours là ? » à 60 m sans question au-dessus de 10 km/h ni deux fois en 24 h, deux « non » = résolu, trajet simulé, « Réparé » avec ou sans photo). Lot 6 en partie : file d'attente hors réseau pour les actions de l'agent, `npm run telephone` (cloudflared, QR code, fermeture auto après 2 h ; jamais ouvert pendant la nuit). 8 tests de bout en bout Playwright verts (habitant, droits, 24 h, doublon, mairie, agent, coupure réseau), 46 tests unitaires.
- 00 h 05 : lot 10, IA : floutage des visages dans le navigateur (MediaPipe), « Masquer une zone » pour les plaques, Gemini (responseJsonSchema) et Mistral testés avec réponses simulées (11 tests), aucun envoi externe sans floutage. 57 tests unitaires, 9 tests de bout en bout verts.
- 00 h 20 : IA, suite : fiabilité mesurée (type confirmé par l'habitant, type gardé après les agents, vraie IA séparée de la simulation, terrain seulement), panneau « Impact » avec le mode et les garde-fous, source de l'analyse sur la fiche incident, commande `npm run ia:essai`. Correction : « Réparé sans photo » était refusé par le serveur. 60 tests unitaires, 11 de bout en bout.
- 00 h : front, passe de finition du kit hackathon : accueil hiérarchisé avec la chaîne complète, pages /demo, /sources, /confidentialite, /et-apres (les liens du pied de page donnaient 404), image de partage, notifications après chaque action sur une fiche, boutons agent de 56 px, onglets mairie défilants sur téléphone, typographie française, ombres teintées, svh. 60 tests unitaires, 14 de bout en bout.
