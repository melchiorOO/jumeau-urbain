# Participer

Tu veux seulement voir le site ? Va sur [LANCER.md](LANCER.md).

Pas besoin de connaître tout le projet : choisis une zone, lis son guide, améliore-la, renvoie-la.

## Une seule fois
1. Accepte l'invitation GitHub reçue par e-mail.
2. Installe [Node.js](https://nodejs.org) (version 22 ou plus), [Git](https://git-scm.com) et [GitHub CLI](https://cli.github.com).
3. Le dépôt est public : sans réglage, ton adresse e-mail le devient aussi. Sur https://github.com/settings/emails, coche « Keep my email addresses private » et « Block command line pushes that expose my email », puis copie l'adresse en `@users.noreply.github.com` affichée sur cette page.
4. Dans un terminal (avec cette adresse à la place de `TON_ADRESSE_NOREPLY`) :
```bash
gh auth login
gh repo clone melchiorOO/jumeau-urbain
cd jumeau-urbain
git config user.email TON_ADRESSE_NOREPLY
npm install
npm run dev
```
L'application s'ouvre sur http://localhost:3000, avec des données de démo. Aucune clé n'est nécessaire : l'IA est simulée. Ta base reste sur ton PC.

## À chaque fois, avec Claude
Ouvre Claude Code dans le dossier et accepte de faire confiance au projet (cela active le contrôle des zones). Puis dis simplement ce que tu veux :

> Je veux améliorer l'écran de l'agent.

Claude te dit qui travaille sur quoi, réserve la zone, fait le travail, puis te propose de l'envoyer. Si la zone est prise, il te prévient et te dit par qui.

## À chaque fois, sans Claude
```bash
git switch main && git pull
npm run equipe                                # qui travaille sur quoi
npm run equipe prendre agent "refaire le brief"   # réserve et crée la branche
# … tes modifications …
npm run verifier
git add -A && git commit -m "feat: brief plus court"
git push -u origin HEAD
gh pr create                                  # propose tes changements
npm run equipe rendre agent                   # quand c'est fusionné
```
GitHub vérifie chaque pull request tout seul. Quand c'est vert, on fusionne.

## Les zones
| Zone | Contenu |
|---|---|
| [`habitant`](equipe/zones/habitant.md) | Habitant : signaler et suivre |
| [`agent`](equipe/zones/agent.md) | Agent : service, tournée, tâches |
| [`conduite`](equipe/zones/conduite.md) | Conduite : navigation façon Waze |
| [`fiche`](equipe/zones/fiche.md) | Fiche incident, correction, réparation |
| [`mairie`](equipe/zones/mairie.md) | Mairie : jumeau, catégories, historique |
| [`tournees`](equipe/zones/tournees.md) | Mairie : agents, emplois du temps, tournées |
| [`assistant`](equipe/zones/assistant.md) | Mairie : assistant de discussion |
| [`cartes`](equipe/zones/cartes.md) | Cartes : fond, couleurs, épingles |
| [`design`](equipe/zones/design.md) | Design : couleurs, boutons, animations |
| [`ia`](equipe/zones/ia.md) | IA : analyse des photos |
| [`ville`](equipe/zones/ville.md) | Données de la ville : rues, lieux, organismes |
| [`pages`](equipe/zones/pages.md) | Pages d'information et textes |
| [`socle`](equipe/zones/socle.md) | Socle commun : base, serveur, réglages |

[Voir qui travaille sur quoi en ce moment](https://github.com/melchiorOO/jumeau-urbain/issues?q=is%3Aissue+is%3Aopen+label%3Azone+label%3A%22en+cours%22)

Une zone bloquée par quelqu'un qui n'y travaille plus ? Demande-lui de la rendre, ou retire son nom de l'issue de la zone.
