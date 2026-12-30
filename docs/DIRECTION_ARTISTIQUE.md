# Identité MiCiud

Décidée le 30 décembre 2026. À suivre pour tout nouvel écran, l'affiche, la vidéo et le dossier.

![Logo MiCiud](identite/logo-et-nom-fond-clair.svg)

## Le nom
**MiCiud** : le début de « Mi Ciudad », « ma ville » en espagnol, sans le « ad ». Toujours écrit ainsi, M et C en majuscules.
Slogan : **« Vous signalez. On répare. »**

## Le logo
Deux plots de chantier se croisent, l'habitant et l'agent. Ensemble, ils forment un M. Dans le nom, les points des « i » sont deux petits plots.

| Fond | Fichier |
|---|---|
| Chocolat (à préférer) | [`logo-et-nom-fond-chocolat.svg`](identite/logo-et-nom-fond-chocolat.svg) |
| Blanc ou crème | [`logo-et-nom-fond-clair.svg`](identite/logo-et-nom-fond-clair.svg) |
| Bleu ciel | [`logo-et-nom-fond-ciel.svg`](identite/logo-et-nom-fond-ciel.svg) |
| Une seule couleur (tampon, gravure) | [`noir`](identite/logo-une-couleur-noir.svg), [`blanc`](identite/logo-une-couleur-blanc.svg) |

Ne pas l'étirer, le pencher, changer ses couleurs ni ajouter d'ombre. Laisser autour un vide au moins égal au quart de sa hauteur.
Dans le code : `<Logo titre={NOM_PRODUIT} />` (`src/composants/Logo.tsx`).

## Les couleurs

| Nom | Code | Usage | Classe |
|---|---|---|---|
| Chocolat | `#4A2A1A` | en-tête, menus, bouton principal | `marine`, `dock` |
| Ciel | `#8FD0FF` | accent : onglet actif, action flottante | `corail` |
| Crème | `#F7E7D0` | texte sur chocolat, fonds d'affiche | `creme` |
| Bleu | `#3F7FB0` | croisement du logo | `dore` |
| Bleu trajet | `#1F74BD` | itinéraire et position | `route` |
| Encre | `#2B170D` | textes | `texte` |

Les classes gardent leurs anciens noms (`marine`, `corail`) pour ne pas casser le travail des autres. Valeurs : `src/app/globals.css` et `src/client/couleurs.ts`.

**Couleurs d'urgence, réservées aux incidents :** rouge `#C8171E` danger, orange `#E8890C` à vérifier, vert `#1F9D55` réparé ou peu urgent. Toujours avec un mot, un chiffre ou une icône. Jamais de bouton rouge, sauf pour supprimer ou quitter.

## La police
**Urbanist**, dans une version modifiée : **le zéro est toujours barré**, pour ne pas le confondre avec la lettre O. Fichier et licence : `src/app/police/`. Ne pas la remplacer par l'Urbanist de Google Fonts, qui n'a pas de zéro barré.

## Les formes
- Boutons : coins de 14 px. Cartes : 18 px. Au moins 44 px de haut pour tout ce qui se touche.
- Types d'incidents : icônes pleines (`src/composants/icones-categories.tsx`). Le reste de l'interface : icônes au trait (lucide).
- Carte : palette « crème » par défaut. Autres palettes avec `?theme=vif`, `?theme=nuit` ou `?theme=contraste`.

## Le ton
« Vous », phrases courtes, un verbe d'action. Pas de blague quand il y a un danger.

## Pas encore vérifié
Marques déposées (INPI), noms de domaine de « MiCiud », ressemblance avec tous les logos existants. À faire avant tout usage hors du concours.
