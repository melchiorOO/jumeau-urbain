# MiCiud

![MiCiud : vous signalez, on répare](src/app/opengraph-image.png)

Prototype du hackathon PIP 2027 (AMJE), sujet « IA pour les territoires ». Un habitant photographie un incident, l'IA le classe et le place sur la carte des agents, la mairie reçoit une tournée proposée. **L'agent décide.** Preuve de concept : Aix-en-Provence.

![Le projet : l'habitant signale, l'IA analyse la photo, la carte se met à jour, la mairie décide, l'agent répare](docs/dessins/01-vue-ensemble.png)

## La présentation

Deux versions du dossier, à comparer :

| V2 | V3 (textes factices) |
|---|---|
| [![Le dossier V2 en 12 pages](docs/dossier/apercu.jpg)](docs/dossier/MiCiud_dossier_V2.pdf) | [![Le dossier V3 en 12 pages](docs/dossier/v3/apercu.jpg)](docs/dossier/v3/MiCiud_pitch_V3.pdf) |

[Les ouvrir ou les modifier dans PowerPoint](docs/dossier/README.md)

## Voir le site

**En ligne : [miciud.netlify.app](https://miciud.netlify.app)** (mode d'emploi : [docs/MISE_EN_LIGNE.md](docs/MISE_EN_LIGNE.md)). Sur ton ordinateur :

**Suis [LANCER.md](LANCER.md)** : installation pas à pas, sans savoir coder. Sous Windows, il suffit de double-cliquer sur `LANCER.bat`. Les autres dessins expliquent [chaque partie](LANCER.md#comprendre-en-dessins).

L'identité (logo, couleurs, police, ton) est dans [docs/DIRECTION_ARTISTIQUE.md](docs/DIRECTION_ARTISTIQUE.md).

Pour préparer l'oral : [docs/PRESENTATION.md](docs/PRESENTATION.md).

## Participer

Le projet est découpé en zones indépendantes. Tout est expliqué dans [CONTRIBUTING.md](CONTRIBUTING.md). `npm run equipe` montre qui travaille sur quoi. Les agents IA suivent [AGENTS.md](AGENTS.md).

## Lancer (développement)

```bash
npm install
npm run dev          # http://localhost:3000, données de démo chargées au premier lancement
npm run v1           # version de démonstration (build + serveur), sans IA réelle par défaut
```

Trois adresses, sans code d'accès en local :

| Adresse | Pour qui |
|---|---|
| `/` | l'accueil du site : on y signale directement |
| `/connexion` | agents et mairie : le code ouvre le bon espace |
| `/signaler` | l'habitant : photo, position, confirmation |
| `/agent` | l'agent sur téléphone ou iPad : « Start My Shift », tournée, brief, navigation, réparation |
| `/mairie` | la mairie : jumeau, catégories, agents, tournées, historique, assistant (simulé) |
| `/dev` | liens et clé d'IA, seulement depuis ce PC |

## Vérifier

```bash
npm run verifier     # types, lint, tests unitaires, build
npm run test:e2e     # parcours dans un vrai navigateur (Playwright, port 3100)
```

## Où lire la suite

- `docs/ARCHITECTURE.md` : la carte du code, les règles de rangement, comment ajouter quelque chose.
- `docs/DECISIONS.md` : chaque choix et sa raison, numéroté.
- `docs/A_REPRENDRE.md` : ce qui n'a pas pu être fait et la solution de repli.
- `.env.example` : les réglages (clé d'IA, fond de carte). La clé ne va jamais dans le code ni dans le navigateur.

Toute donnée inventée porte `origine: "synthetique"` et un badge « Données de démonstration » à l'écran.

## Licence

Code sous licence [MIT](LICENSE). Les données de `villes/` gardent leurs licences : ODbL (© les contributeurs d'OpenStreetMap) et Licence Ouverte 2.0, détail dans `villes/aix-en-provence/LISEZMOI.md`.
