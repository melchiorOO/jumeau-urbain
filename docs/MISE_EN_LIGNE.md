# Le site en ligne

**https://miciud.netlify.app** : ouvert à tous côté habitant. Les espaces `/agent` et `/mairie` demandent un code, à demander à Melchior. Ne jamais écrire ces codes sur GitHub.

## Comment ça marche
- Hébergeur : Netlify, offre gratuite. Base de données : celle de Netlify, créée automatiquement grâce au paquet `@netlify/database`.
- En ligne, tout le monde voit les mêmes signalements. Sur un ordinateur, `npm run dev` garde sa propre base locale.
- L'IA est **simulée** en ligne : aucune clé n'y est installée.
- Un envoi sur GitHub **ne met pas** le site en ligne à jour : la publication se fait à la main, ce qui évite d'épuiser l'offre gratuite.

## Publier avec le bouton (toute l'équipe)
Sur GitHub : onglet **Actions**, **Publier le site**, **Run workflow**. Il publie la version de `main`.

À préparer une seule fois, par Melchior :
1. Netlify, *User settings > Applications > Personal access tokens* : créer une clé, avec une date de fin après le 4 février 2027. Elle donne accès à **tout** le compte Netlify.
2. GitHub, *Settings > Environments* : créer l'environnement `site`. Dans *Deployment branches and tags*, n'autoriser que `main`.
3. Dans cet environnement, *Environment secrets* : `NETLIFY_AUTH_TOKEN` (la clé) et `NETLIFY_SITE_ID` (Netlify, *Project configuration > General > Project ID*).

## Publier depuis un ordinateur (propriétaire du compte Netlify)
Depuis une copie propre du dépôt, **sans fichier `.env`** (sinon une clé pourrait partir avec le site) :
```bash
git clone https://github.com/melchiorOO/jumeau-urbain.git miciud-en-ligne
cd miciud-en-ligne
npm ci
npx netlify-cli link --name miciud
npx netlify-cli deploy --prod
```
Chaque publication consomme 15 crédits sur les 300 offerts par mois : **regrouper les changements**, une vingtaine de publications au plus. Crédits épuisés : le site peut s'arrêter jusqu'au mois suivant.

## Réglages Netlify (Project configuration > Environment variables)
| Nom | Rôle |
|---|---|
| `CODE_AGENT`, `CODE_MAIRIE` | codes d'accès (chiffres seulement) |
| `SECRET_SESSION` | signature des connexions, au moins 16 caractères au hasard |
| `ACCES_LIBRE` | `0` : codes toujours demandés |
| `IA_FOURNISSEUR` | `simulation`, ou `mistral` / `gemini` pour la vraie IA |
| `MISTRAL_API_KEY`, `MISTRAL_MODELE` | la clé, et le modèle (`mistral-small-2603`) ; `GEMINI_…` pour Gemini |
| `IA_LIMITE_PAR_JOUR` | photos envoyées à l'IA par jour, 200 si vide ; au-delà, les signalements passent « à vérifier » |

Un réglage changé ne compte qu'après une nouvelle publication.

## Brancher Mistral
1. Sur console.mistral.ai : ajouter un peu de crédit, puis *Admin Panel > Billing > Limits* pour fixer un plafond.
2. *Admin Panel > Privacy* : couper « Anonymous improvement data », sinon les photos peuvent servir à entraîner leurs modèles.
3. Créer une clé réservée au site, l'essayer d'abord sur un ordinateur avec `/dev`, puis la saisir dans les réglages ci-dessus. Jamais dans GitHub ni dans une conversation.

## Avant le test à Aix
- Essayer le site sur de vrais téléphones : photo, position, GPS.
- « Réinitialiser la démo » côté mairie efface les données de démonstration : ne pas le faire pendant le test.
- IA réelle : l'essayer sur nos photos de test, puis fixer un plafond de dépense. Avec Gemini, Google exige l'offre payante pour un site ouvert au public en Europe.
