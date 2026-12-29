# Décisions prises pendant la nuit

Chaque choix pris sans l'équipe, avec la raison. À relire et à confirmer.

| # | Sujet | Choix | Pourquoi |
|---|---|---|---|
| 1 | Dossier du code | `hackathon amje/jumeau-urbain/`, à côté des anciens fichiers, sans les modifier | Ne pas mélanger code et documents de l'équipe |
| 2 | Version de Next.js | 16.5 (actuelle), avec « Cache Components » laissé actif comme le propose l'installateur | Option par défaut de la version ; toutes les routes API attendent une vraie requête (`connection()`) pour ne jamais lire la base pendant la construction |
| 3 | Pages | Pages légères côté serveur, écrans interactifs côté navigateur qui appellent les routes API | Plus simple à reprendre pour une équipe non développeuse ; les droits restent contrôlés par les routes API |
| 4 | Lancement des scripts TypeScript | `tsx` | Exécute les scripts sans étape de compilation |
| 5 | Codes de démo | 6 chiffres aléatoires, générés dans `.env` au premier lancement | Demandé par la mission |
| 6 | Rues chargées | Voies circulées et piétonnes d'OSM (pas les voies de service ni les chemins) | Taille du fichier et lisibilité ; noté dans `LISEZMOI.md` |
| 7 | Hôpitaux | OpenStreetMap au lieu de FINESS | Repli prévu par la mission ; noté comme manque |
| 8 | Arrêts | GTFS « AIXENBUS » trouvé sur transport.data.gouv.fr ; on cite la page du jeu, pas le lien direct (il contient un jeton publié) | Aucune clé dans le projet |
| 9 | Centre de la carte | Centre-ville historique [5.4474, 43.5297], pas le centre géométrique de la commune | Le centre géométrique tombe en campagne |
| 10 | Indice de santé, réparations | 5 points par réparation du même type **au-delà de la première** sur 12 mois, 25 au plus | Lecture de « réparation du même type » : c'est la répétition qui pénalise. À confirmer |
| 11 | Signalement non reconnu | Catégorie « À classer », statut `a_verifier`, l'habitant choisit le type | Ne pas faire croire qu'on a compris ; ne jamais perdre un signalement |
| 12 | Déchets | Routés vers la Métropole (hypothèse « À confirmer »), donc statut `transmis` | Règle de l'exemple de la mission |
