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
| 13 | Tournée : dépôt | Centre-ville [5.4474, 43.5297] en attendant l'adresse du centre technique | Aucune adresse fiable trouvée dans les données ouvertes. Hypothèse affichée à l'écran |
| 14 | « Toujours là ? » | Une question par incident toutes les 24 h, tous agents confondus (contrôlé par le serveur) ; deux « non » sans « oui » entre les deux = résolu. Il faut donc au moins deux jours pour clore par passages | Lecture stricte de la règle des 24 h. Une photo « Réparé » clôt tout de suite |
| 15 | Trajet simulé | 12 m tous les 0,4 s (accéléré), annoncé comme de la marche à 5 km/h ; part près du premier arrêt de la tournée | Démonstration en moins d'une minute, sans passer sous le seuil de 10 km/h |
| 16 | Pics 3D | Seuls les cumuls de danger ≥ 0,5 montent (un petit incident isolé reste à plat), opacité 0,6 | Sans seuil, la carte était couverte d'hexagones et illisible |
| 17 | Tunnel téléphone | Tunnel rapide Cloudflare sans compte ; fermeture automatique après 2 h (8 h au plus, `--heures`) | Ne jamais laisser d'adresse publique ouverte par oubli |
| 18 | Floutage des visages | MediaPipe Face Detector (Apache-2.0), modèle `blaze_face_short_range` livré dans `public/modeles/`, moteur servi par le site (aucun CDN). Détection sur l'image entière et sur 4 quarts, pixellisation irréversible avec 20 % de marge | L'original ne quitte pas le téléphone. Le modèle « courte portée » rate des visages lointains : d'où les quarts, sans garantie |
| 19 | Floutage des plaques | Pas de détecteur léger à licence compatible : outil « Masquer une zone » au doigt. `floutageOk` = le détecteur de visages a tourné. **Manque assumé** : une plaque non masquée peut partir vers l'IA externe | À trancher : exiger un masquage manuel avant tout envoi externe ? |
| 20 | Gemini | Champ `responseJsonSchema` (le champ `responseSchema` est déprécié dans la doc de Google). Nom du modèle dans `.env`, aucun par défaut | Les noms changent souvent |

## 21. Front : shadcn/ui comme socle, branché sur le thème existant
- Kit hackathon : une seule bibliothèque principale. shadcn/ui (base Nova) est installé ; ses variables pointent sur les couleurs de `globals.css` (marine, bordures, danger), sans second jeu de couleurs ni mode sombre. La police Geist ajoutée par l'installeur est retirée : la DA impose Plus Jakarta Sans.
- Seuls le bouton et les notifications (sonner) sont gardés. Les bibliothèques du kit (Arc UI, beUI…) s'installent dessus si besoin.
- Typographie française : espace insécable avant « ? ! : ; » et à l'intérieur des guillemets, appliquée par l'analyseur TypeScript au seul texte affiché.

## 22. Trois liens, DA claire corail, agent en carte plein écran (30 déc. 2026, nuit 2)
- Trois adresses directes, sans choix de rôle : `/` (→ `/signaler`, habitant), `/agent`, `/mairie`. `/dev` donne les liens et la clé IA.
- Sans code en local (PC, réseau de la maison) ; à travers le lien téléphone (Cloudflare), les codes restent. `ACCES_LIBRE=0` les remet partout (tests).
- La clé IA se colle sur `/dev` : écrite dans `.env` côté serveur, jamais renvoyée (4 derniers caractères seulement), refusée hors local et depuis un autre site.
- DA : fond clair façon Plans, encre `#1C1C24`, corail `#FF7A59` pour l'action principale (texte foncé, contraste AA), menu foncé façon dock.
- Carte : fond positron recoloré, commune + 12 km, marge estompée en anneaux, épingles à icône par type, chaleur lisse (plus d'hexagones).
- Mairie : menu Jumeau, Tournées, Historique. Les autres panneaux restent ouverts par l'adresse (`#impact`, `#decider`…), hors menu, en attendant la décision de l'équipe.
- Tournées : 6 arrêts et 2 h 30 au plus par défaut. Aperçu : seuls les arrêts restent sur la carte.
- Agent : carte en accueil, menu fixe en bas (Carte, Autour de moi, Prendre une tournée, À la main, Simuler un trajet), volet qui monte ; « Toujours là ? » en notification empilée.

## 23. Navigation de l'agent façon Waze (30-31 déc. 2026, nuit 3)
- Sur une tournée validée : « Démarrer » (GPS du téléphone) ou « Simuler la conduite » (démo, 30 km/h affichés, accélérée ×3, arrêt automatique à chaque arrêt).
- Vue véhicule : carte inclinée qui tourne dans le sens de la marche, bâtiments en volume, trajet restant en bleu, fait en gris.
- Consignes calculées sur le tracé de la tournée (virages à plus de 35°, regard 20 m avant et après), noms de rue lus dans le fichier ville. Si l'agent sort du tracé (3 positions GPS de suite à plus de 40 m) : nouveau chemin depuis sa position, dans le même ordre d'arrêts. Sans réseau : bandeau « Hors itinéraire ».
- « Toujours là ? » façon Waze sur chaque incident ouvert à moins de 30 m du tracé, 150 m avant, deux boutons, s'efface en 10 s. Posé en roulant : `reglagesPassage.conduite` (rayon 250 m, 90 km/h) ; `autorisee: false` revient à la règle de la mission (rien au-dessus de 10 km/h).

## 24. Couleurs de la carte (30 déc. 2026)
- Fond OpenFreeMap « liberty » (parcs, bois, écoles, hôpitaux, terrains de sport distincts) à la place de « positron », recoloré par `src/composants/carte/themes.ts`.
- Trois palettes : « vif » (par défaut : verts francs, eau bleue, grands axes jaune et orange), « nuit » (sombre), « contraste » (blanc net, autoroutes corail). Aperçu par `?theme=nuit` dans l'adresse, mémorisé sur l'appareil.
- Les points d'intérêt du fond (commerces, arrêts) sont masqués : ils couvraient les incidents.

## 25. Moins de texte, DA en mouvement, back-end rangé (nuit du 30 au 31 déc. 2026)
- Textes secondaires retirés : sous-titres de la liste « Par priorité », libellés de la barre de l'agent (icônes seules, nom au survol et pour les lecteurs d'écran), sous-lignes des listes de l'agent (il reste la distance), sous-titre de l'habitant, « Étape n sur 3 » (barre seule).
- Liens du document « DA UI pour l'app » réécrits sans nouvelle bibliothèque, chacun à un endroit : arc du « + » de l'agent (beUI arc-dock, gooey plus menu), « Envoyer » qui décolle (send-button), « Refaire une proposition » qui tourne (refresh-button), éclat au clic sur « Toujours là » et « Réparé » (click-burst), chiffres qui roulent (number pop-in), pastille de dangers sur le menu mairie (notification badge), clé masquée sur /dev (password-reveal), calendrier des actions dans l'Historique (heat-calendar), notifications foncées empilées (toast-stack), points qui chauffent pendant l'envoi de la photo (heat-word). Non appliqués : signature, note vocale (nouvelles fonctions), lien « studio » (illisible sans navigateur).
- Mouvement commun dans `src/app/mouvement.css` : appui en 80 ms, retour en 160 ms, courbe douce, rebond seulement pour ce qui « arrive » ; tout est coupé avec « réduire les animations ».
- Back-end : les routes ne touchent plus la base, la logique est dans `src/serveur/` (fiche-incident, liste-incidents, suivi, rejetes, demo, décisions). Carte du code : `docs/ARCHITECTURE.md`.

## 26. Retours V2 (30 déc. 2026, prioritaires sur les consignes plus anciennes)
- Cartes : seule la commune est visible (masque opaque, `src/composants/carte/commune.ts`), palette « vif » plus contrastée. Le style est peint avant la création de la carte. Remplace la marge estompée du § 22.
- Bouton à glisser (`mouvement/BoutonGlisser.tsx`) : envoi de l'habitant, « Start My Shift », fin de réparation. N'agit qu'au bout ; un vrai bouton équivalent sert au clavier et aux lecteurs d'écran.
- Agent : plus d'onglet « Autour de moi » ; titres seuls dans la tournée ; brief avant départ ; tâches validées une par une. « Terminer » ne supprime rien : le reste redevient distribuable.
- La distance avant le prochain virage reste affichée en conduite : sans elle, le guidage ne sert à rien. Les autres kilomètres et durées ont disparu des tournées.
- Fiche : « Santé de la rue » et « Historique » repliés. « Pourquoi cette priorité » replié aussi, côté mairie seulement.
- Mairie : Jumeau, Catégories, Agents, Tournées, Historique. Le curseur de temps et les couches à cocher sont retirés.
- Démo réduite à 5 incidents et 6 agents fictifs (« Agent 1 » à « Agent 6 »). Local de départ provisoire (centre-ville), à définir avec le client.
- Simulé par des règles, et écrit à l'écran : analyse de la description de l'agent (`domaine/description-terrain.ts`), assistant (`domaine/assistant.ts`).
- Dictée : reconnaissance vocale du navigateur, en https ou sur localhost seulement ; ailleurs, micro du clavier. Le navigateur peut envoyer le son à son éditeur : à revoir avec le DPO.
- Non construit, à la demande de l'équipe : détection des arrêts par les capteurs du téléphone.

## Trajets optimisés (30 déc. 2026)
- Chemin entre deux points : le plus **rapide** (Dijkstra en secondes), plus le plus court. Vitesses par type de voie dans `config/reglages.ts` : des **hypothèses**. Zone piétonne au pas, donc évitée sauf si l'arrêt s'y trouve.
- Ordre des arrêts : meilleur ordre garanti jusqu'à 10 arrêts (Held-Karp). Coût = minutes de conduite + 0,3 × minutes d'attente de chaque danger élevé (gravité 4). Au-delà de 10 : amélioration pas à pas, sans garantie.
- Partage entre agents : la priorité choisit les incidents, puis une recherche locale échange les arrêts entre agents. Équilibre et métiers gardés. Très bonne solution, pas forcément la meilleure.
- Vitesses apprises : en GPS réel seulement (jamais en simulation), les trajets corrigent l'hypothèse de chaque type de voie (moyenne bayésienne, `domaine/vitesses.ts`). Le serveur ne garde que des cumuls par type de voie : ni position, ni agent. C'est de l'apprentissage statistique, pas de l'IA générative.
- Position exacte : départ, arrêts et véhicule sont placés à leur endroit dans la rue, pas au carrefour voisin. Au recalcul, le sens de marche compte : repartir à l'opposé coûte un demi-tour (30 s, hypothèse).
- Limitations de vitesse : reprises d'OpenStreetMap (`vitesse_max_kmh`), non vérifiées sur place, connues pour 54 % des tronçons d'Aix. Une limitation est un plafond, pas une vitesse réelle : elle corrige la vitesse du type de voie (`reglagesLimitation`). Ailleurs, seule l'hypothèse par type de voie sert. Les vitesses apprises sont ramenées à la limitation habituelle du type avant d'être cumulées.
- Voies privées ou interdites aux véhicules (`acces_restreint`, OpenStreetMap) : jamais en raccourci, empruntées seulement s'il n'y a pas d'autre moyen d'atteindre un arrêt.
- Bouton « Ouvrir dans » en navigation : l'arrêt suivant s'ouvre dans Google Maps, Waze ou Plans (appareils Apple seulement), avec le trafic. Le choix est retenu sur le téléphone, pour chaque agent. Simples liens, sans clé ni frais ; notre calcul garde l'ordre des arrêts, l'application choisit le chemin. Pendant ce temps, pas de « Toujours là ? » ni de vitesses apprises. L'application reçoit le lieu de l'arrêt, et la position du téléphone selon les réglages de l'agent.
- Non pris en compte dans notre calcul : trafic en direct, interdictions de tourner, travaux.

## 27. Identité MiCiud (30 déc. 2026)
- Choisi par l'équipe : nom « MiCiud », palette « Chocolat et ciel », logo « Dúo » (deux plots qui forment un M), police Urbanist avec le zéro toujours barré. Règles complètes : [DIRECTION_ARTISTIQUE.md](DIRECTION_ARTISTIQUE.md). Remplace la DA corail (section 22) et Plus Jakarta Sans (section 21).
- Urbanist n'a pas de zéro barré : il a été ajouté à la police elle-même (licence OFL), donc aucun réglage à activer.
- Carte : nouvelle palette « crème » par défaut ; « vif », « nuit » et « contraste » restent disponibles avec `?theme=`.
- Orange gardé pour « à vérifier » : la marque n'étant pas orange, pas de confusion.
- Les classes `marine` et `corail` gardent leur nom mais changent de couleur. L'adresse du dépôt reste `jumeau-urbain`.

## 28. Couleurs « Lavande et blé » (30 déc. 2026)
- Remplace « Chocolat et ciel » (section 27). Nom, logo, police et formes ne changent pas.
- Orange « à vérifier » plus soutenu (`#DB5F0A`) et axes de la carte plus pâles, pour ne pas les confondre avec le blé. Itinéraire en violet.

## 29. Back-end plus solide et plus fluide (30 déc. 2026)
- Signalements simultanés du même problème : traités un par un dans la ville, donc un seul incident. L'analyse de la photo reste hors de cette file.
- Tout ou rien : une panne au milieu d'un signalement, d'une tournée ou d'une distribution n'enregistre rien à moitié.
- Même envoi reçu deux fois (coupure de réseau) : le téléphone garde un numéro d'envoi, le serveur rend la même réponse et le même code de suivi.
- Tournées : seule une proposition peut être validée ; un incident ne peut pas être confié à deux agents ; un arrêt retiré d'une tournée validée redevient disponible.
- IA : 12 s par essai, 18 s en tout (`reglagesIa`), pas de second essai si la clé est refusée. Au-delà, le signalement est gardé « à vérifier ».
- Écrans : la demande suivante attend la réponse de la précédente, et s'arrête quand la page est cachée.
- Limite connue : les compteurs anti-abus restent en mémoire, donc propres à chaque serveur en ligne.

## 30. Un code par agent, verrouillé sur sa page (30 déc. 2026)
- Un code agent et un code mairie (`CODE_AGENT`, `CODE_MAIRIE` dans `.env` et dans les réglages Netlify, jamais dans le dépôt).
- Le code agent ouvre **une seule page, la sienne** (agent-1) : plus de menu « Je suis… » pour choisir un autre agent. La session porte un `agentId` (`src/serveur/session.ts`), renvoyé par `/api/session` avec le nom à afficher.
- La mairie garde les droits d'agent sans agent attitré : sur la page agent, elle garde le choix de l'agent (pour inspecter n'importe quelle tournée).
- Plusieurs agents possibles plus tard : variable `CODES_AGENTS="code=agent-2,…"`.
- Limite assumée : codes courts volontairement, pour la démo du jury ; à rallonger après le hackathon (sinon n'importe qui entre sur le site public).

## 31. Écritures réservées aux pages du site (31 déc. 2026)
- Toute écriture envoyée par la page d'un autre site est refusée (`refuserAutreSite`, dans l'enveloppe commune des routes).
- Codes faux : 50 par 10 minutes, toutes adresses confondues, en plus de 10 essais par minute et par adresse. Au-delà, personne ne peut se connecter pendant quelques minutes ; les sessions ouvertes continuent.
- L'adresse du visiteur vient seulement de l'en-tête de l'hébergeur en place.
- Accès libre à la maison : seulement `localhost` ou une vraie adresse locale, pas un nom de domaine qui y ressemble.
- Une tournée compare au plus 60 incidents, les plus prioritaires (`candidatsMax`). Les autres sont listés « à prévoir ».
- L'habitant ne peut plus changer le type d'un incident déjà traité par les services.
- Effacer des signalements efface aussi leurs photos.

## 32. La liste du matin (31 déc. 2026)
- Le tri par IA et les doublons existent déjà chez d'autres. Le projet se recentre : quoi réparer d'abord, dans quel ordre, et pourquoi. Cible : intercommunalités et villes de plus de 10 000 habitants.
- Mairie : Ce matin, Demandes, Tournées (avec les agents), À refaire, Preuves, Historique. Remplace les onglets de la section 26.
- Import des demandes existantes : tableau CSV ou courriels collés. Tri par **règles**, sans IA ni service extérieur. Adresse placée dans la rue avec 5 m par numéro : une **hypothèse**. Courriels et téléphones retirés, noms non détectés. 500 demandes au plus par fichier.
- Rejeu : même calcul que les tournées, sur 19 457 vraies demandes de Paris (7 au 13 septembre 2026, ODbL). Gravité **estimée** par type. `npx tsx scripts/rejeu-paris.ts` le refait. Un calcul, pas un essai en ville.
- À refaire : 3 réparations du même type en 6 mois, espacées d'au moins 7 jours. Coûts saisis par la mairie, jamais inventés.
- Retirés : assistant simulé, Décider, Simulateur, Organismes, Villes, énergie. Ils restent dans l'historique Git.

## Une page d'accueil pour le site (31 déc. 2026)
- Demande de Gabriel : un site utilisable sans installer d'application, où l'on entre directement en habitant, sans choix de rôle. `/` ne renvoie plus vers `/signaler` : le signalement commence sur la page d'accueil, avec le suivi par code en dessous. `/signaler` reste l'écran seul, ouvert par l'icône installée.
- Agents et mairie : un seul lien « Se connecter » (`/connexion`). Le code dit lui-même quel espace il ouvre. Les adresses directes `/agent` et `/mairie` ne changent pas.
- L'installation reste facultative. Hors ligne, l'accueil s'ouvre aussi : avant, la redirection de `/` échouait.
- Couleurs du dossier : encre et blé en haut, lavande pâle, puis aplat de blé.
- Le plan montre les vraies rues d'Aix (OpenStreetMap), aux couleurs des cartes « crème » et « nuit » ; incidents et tournée y sont fictifs, et c'est écrit dessus.
