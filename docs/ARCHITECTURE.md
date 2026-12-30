# Architecture

À lire avant de toucher au code. Chaque fichier commence par une ligne qui dit ce qu'il fait.

## Les quatre couches

```
navigateur                      serveur (Next.js, même projet)
──────────                      ──────────────────────────────
src/app/<page>/   ──fetch──►    src/app/api/<route>/route.ts   droits + validation, rien d'autre
src/composants/                        │
src/client/                            ▼
                                src/serveur/      lit et écrit la base, appelle l'IA
                                       │
                                       ▼
                                src/domaine/      règles pures : score, doublons, tournée, navigation…
                                src/config/       tous les chiffres réglables
                                src/donnees/      schéma, accès à la base, données de démo
                                src/ia/           un seul point d'entrée vers le modèle (analyse.ts)
```

Sens unique : une couche n'importe que celles du dessous. `src/domaine/` n'importe rien de la base, de React ni du réseau : c'est ce qui le rend testable.

## Les règles de rangement

1. **Une route API fait trois choses** : `exiger()` le bon rôle, `corpsValide()` avec un schéma Zod, puis appeler une fonction de `src/serveur/`. Elle ne touche jamais la base elle-même. Elle répond avec `ok()` ; une erreur prévue se lance avec `new ErreurApi(code, message)`, `route()` la transforme en réponse.
2. **Toute réponse a la même enveloppe** : `{ ok, data, erreur, details }`. Côté navigateur, `appeler()` (`src/client/api.ts`) la déballe ou lance une `ErreurAppel`.
3. **Ce que chaque rôle voit est décidé dans `src/serveur/vues.ts`.** L'habitant ne reçoit jamais la gravité ni le score ; si une route de l'habitant renvoie un incident, elle passe par `vueSuivi`.
4. **Un chiffre réglable va dans `src/config/reglages.ts`**, jamais en dur dans une règle. Les poids du score, la taille des tournées, les rayons, les vitesses y sont.
5. **Une règle métier va dans `src/domaine/`**, avec son test dans `tests/domaine/`.
6. **Plusieurs écritures liées = une transaction** : `enTransaction(db, async (tx) => …)`. À l'intérieur, tout passe par `tx`, jamais par `base()` (PGlite n'a qu'une connexion : blocage assuré). Ce qui est lent (IA, calcul de trajet) se fait avant. Pour comparer puis écrire, commencer par `verrouillerVille(tx, slug)` ou `incidentVerrouille(tx, id)`.
7. **Les données inventées** portent `origine: "synthetique"` ; la carte affiche le badge « Données de démonstration ».

## Les dossiers d'interface

| Dossier | Contenu |
|---|---|
| `src/app/signaler/` | parcours de l'habitant (3 étapes) |
| `src/app/agent/` | espace agent : carte, `DockAgent` (menu du bas), volets, `conduite/` (navigation façon Waze) |
| `src/app/mairie/` | espace mairie : `EspaceMairie` et un `Panneau…` par section |
| `src/composants/` | morceaux partagés : carte MapLibre (`carte/`), fiche incident et réparation (`fiche/`), éditeur de tournée |
| `src/composants/mouvement/` | boutons et chiffres animés repris du document DA (bouton à glisser, rafraîchir, chiffres, champ secret, points de chaleur) |
| `src/components/ui/` | composants shadcn générés (nom anglais imposé par l'outil) ; à ne pas confondre avec `composants/` |
| `src/client/` | code navigateur sans affichage : appels API, position, file hors ligne, floutage, dates |
| `src/app/globals.css` | couleurs, police, boutons de base |
| `src/app/mouvement.css` | durées, courbes et animations communes (appui, pastilles, arc du menu…) |

## Le trajet d'un signalement

1. `/signaler` floute la photo dans le navigateur (`client/floutage.ts`), lit la position, envoie `POST /api/signalements`.
2. `serveur/incidents.ts › recevoirSignalement` : contrôle, analyse (`ia/analyse.ts`), mots de sécurité, doublon à 30 m, rattachement à la rue et au lieu sensible, routage vers le bon organisme, score.
3. L'incident apparaît sur `/agent` et `/mairie` en moins de 5 s (`client/useJumeau.ts` interroge `GET /api/incidents` avec la version connue : rien n'est renvoyé si rien n'a changé).
4. La mairie distribue les tournées (`serveur/distribution.ts` : disponibilités dans `domaine/emploi-du-temps.ts`, répartition dans `domaine/distribution.ts`, ordre des arrêts dans `domaine/tournee.ts`), les modifie, les valide ; l'agent la conduit (`agent/conduite/`).
5. Chaque changement passe par `changerStatut` (transitions de `domaine/statuts.ts`), est écrit dans `evenements` et prévient l'habitant suivi.

## Ajouter quelque chose

- **Une catégorie** : `src/domaine/categories.ts` (code, libellé, gravité de base, service), une icône dans `src/composants/icones-categories.tsx`.
- **Une ville** : un fichier `villes/<slug>.ville.zip` au format de `domaine/fichier-ville.ts` (`npm run ville` le fabrique depuis les données ouvertes).
- **Une route** : `src/app/api/<nom>/route.ts` sur le modèle de `api/rejetes/route.ts`, la logique dans un nouveau `src/serveur/<nom>.ts`.
- **Un fournisseur d'IA** : un fichier dans `src/ia/` qui renvoie un `ResultatAnalyse`, branché dans `ia/analyse.ts`.

## Base de données

PGlite (Postgres dans un dossier : `PGLITE_DIR`, sinon `.donnees/pglite`) : un seul processus à la fois peut l'ouvrir. Arrêter le serveur avant un `next build` qui la lit, et donner un dossier différent à chaque serveur lancé en même temps. Avec `DATABASE_URL`, le même code parle à un vrai Postgres. Schéma : `src/donnees/schema.ts`, migrations : `npm run db:generer`.

Tests du serveur : `tests/serveur/`, sur une base temporaire. Avec `ESSAI_PG=<adresse d'un Postgres jetable>`, ils tournent sur un vrai Postgres (ils vident les tables ; un fichier à la fois, une base par fichier).
