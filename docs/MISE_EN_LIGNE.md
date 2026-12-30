# Le site en ligne

**https://miciud.netlify.app** : ouvert à tous côté habitant. Les espaces `/agent` et `/mairie` demandent un code, à demander à Melchior. Ne jamais écrire ces codes sur GitHub.

## Comment ça marche
- Hébergeur : Netlify, offre gratuite. Base de données : celle de Netlify, créée automatiquement grâce au paquet `@netlify/database`.
- En ligne, tout le monde voit les mêmes signalements. Sur un ordinateur, `npm run dev` garde sa propre base locale.
- L'IA est **simulée** en ligne : aucune clé n'y est installée.
- Un envoi sur GitHub **ne met pas** le site en ligne à jour : la publication se fait à la main, ce qui évite d'épuiser l'offre gratuite.

## Publier une nouvelle version (propriétaire du compte Netlify)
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
| `IA_FOURNISSEUR` | `simulation` |

## Avant le test à Aix
- Essayer le site sur de vrais téléphones : photo, position, GPS.
- « Réinitialiser la démo » côté mairie efface les données de démonstration : ne pas le faire pendant le test.
- Décider de l'IA réelle : vérifier d'abord les conditions de Google pour un site ouvert au public en Europe, et fixer un plafond de dépense.
