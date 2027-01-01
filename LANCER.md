# Lancer et voir le site

Aucune connaissance en code n'est nécessaire. Le site tourne sur **ton** ordinateur : tu peux tout essayer sans rien casser chez les autres.

## 1. Installer Node.js (une seule fois)
Va sur https://nodejs.org/fr/download, prends la version **LTS**, installe-la en laissant les choix par défaut.

## 2. Récupérer le projet
- **Juste pour regarder** : [télécharge le ZIP](https://github.com/melchiorOO/jumeau-urbain/archive/refs/heads/main.zip), puis clic droit, « Extraire tout ». Il faut vraiment l'extraire : rien ne marche depuis l'intérieur du ZIP.
- **Pour modifier aussi** : suis plutôt [CONTRIBUTING.md](CONTRIBUTING.md), puis reviens à l'étape 3.

## 3. Lancer
**Windows** : ouvre le dossier et double-clique sur **`LANCER.bat`**.

**Mac ou Linux** : ouvre un terminal dans le dossier, puis :
```bash
npm install
npm run v1 -- --ouvrir
```

La première fois prend quelques minutes (installation, puis construction). Le navigateur s'ouvre tout seul. **Laisse la fenêtre noire ouverte** : la fermer arrête le site.

## 4. Regarder
| Adresse | Ce que c'est |
|---|---|
| http://localhost:3000/signaler | l'habitant |
| http://localhost:3000/agent | l'agent municipal |
| http://localhost:3000/mairie | la mairie (sur ordinateur) |
| http://localhost:3000/demo | le scénario complet, pas à pas |

| Habitant | Agent | Mairie |
|---|---|---|
| <img src="docs/captures/habitant.png" width="200" alt="Écran de l'habitant : la photo, la carte et le bouton Glisser pour signaler"> | <img src="docs/captures/agent.png" width="200" alt="Écran de l'agent : sa tournée de quatre arrêts"> | <img src="docs/captures/mairie.png" width="480" alt="Écran de la mairie : la carte et les statistiques"> |

Fonds de carte : © les contributeurs d'OpenStreetMap, OpenFreeMap, OpenMapTiles.

**Un essai en 3 minutes**
1. Habitant : « photo d'exemple », Nid-de-poule, glisse pour signaler, puis réponds « Oui ».
2. Mairie : ton signalement apparaît. Onglet Tournées, « Proposer les tournées », « Tout valider ».
3. Agent : glisse « Start My Shift », choisis un agent qui a reçu une tournée, puis « Ma tournée ».

**Avec l'allure d'un téléphone, sur ordinateur** : dans Chrome ou Edge, appuie sur F12, puis Ctrl + Maj + M.

**Sur ton vrai téléphone** : même Wi-Fi que l'ordinateur, puis tape l'adresse « Sur un téléphone » affichée dans la fenêtre noire, suivie de `/signaler` ou `/agent`. Si Windows demande d'autoriser Node.js sur le réseau, accepte pour les réseaux **privés**. La position GPS et la dictée ne marchent pas par ce lien : place le repère à la main.

## Comprendre en dessins
### Le projet
![Le projet : l'habitant signale, l'IA analyse la photo, la carte se met à jour, la mairie décide, l'agent répare](docs/dessins/01-vue-ensemble.png)
### Côté habitant
![Habitant : photo, visages floutés, lieu, confirmation, page de suivi](docs/dessins/02-habitant.png)
### En coulisses
![Coulisses : lecture de la photo, doublons, bon service, priorité, point sur la carte](docs/dessins/03-coulisses.png)
### Mairie et agent
![Tournée : problèmes à traiter, tournées proposées, validation, agent guidé, réparation en photo](docs/dessins/04-tournee.png)

**Ce qui est simulé** : sans clé, l'IA qui lit la photo est simulée. Le tri des demandes importées et la correction décrite par l'agent fonctionnent par des règles, sans IA. Les tournées sont optimisées par calcul ; les vitesses de conduite sont des hypothèses, corrigées par les trajets GPS des agents. Les 5 incidents et les 6 agents de départ sont fictifs.

## Si ça bloque
| Problème | Solution |
|---|---|
| Windows affiche un avertissement en ouvrant `LANCER.bat` | Vérifie que le ZIP vient bien du lien ci-dessus. Sinon, ouvre `cmd` dans le dossier et tape les commandes de Mac ou Linux. |
| « npm n'est pas reconnu » | Node.js n'est pas installé, ou il vient de l'être : ferme la fenêtre et recommence. |
| PowerShell refuse `npm` (« exécution de scripts désactivée ») | Utilise `cmd` (Invite de commandes) à la place. |
| « Le port 3000 est déjà utilisé » | Le site tourne déjà dans une autre fenêtre : ferme-la, ou va sur http://localhost:3000. |
| La carte reste vide | Il faut Internet pour le fond de carte. Attends quelques secondes, puis recharge. |
| Tu veux repartir de zéro | Ferme le site, supprime le dossier `.donnees`, relance. |
| Autre chose | Copie le message de la fenêtre noire à ton Claude, ou dans une [issue](https://github.com/melchiorOO/jumeau-urbain/issues/new). Retire d'abord les codes et les clés : tout y est public. |
