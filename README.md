# Jumeau urbain (nom provisoire)

Prototype du hackathon PIP 2027 (AMJE), sujet « IA pour les territoires ». Un habitant photographie un incident, l'IA le classe et le place sur la carte des agents, la mairie reçoit une tournée proposée. **L'agent décide.** Preuve de concept : Aix-en-Provence.

## Lancer

```bash
npm install
npm run dev          # http://localhost:3000, données de démo chargées au premier lancement
npm run v1           # version de démonstration (build + serveur), sans IA réelle par défaut
```

Trois adresses, sans code d'accès en local :

| Adresse | Pour qui |
|---|---|
| `/signaler` (et `/`) | l'habitant : photo, position, confirmation |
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
