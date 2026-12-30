# Identité MiCiud

Décidée le 30 décembre 2026, couleurs « Lavande et blé ». À suivre pour tout nouvel écran, l'affiche, la vidéo et le dossier.

![Logo MiCiud](identite/logo-et-nom-fond-blanc.svg)

## Le nom
**MiCiud** : le début de « Mi Ciudad », « ma ville » en espagnol, sans le « ad ». Toujours écrit ainsi, M et C en majuscules.
Slogan : **« Vous signalez. On répare. »**

## Le logo
Deux plots de chantier se croisent, l'habitant et l'agent. Ensemble, ils forment un M. Dans le nom, les points des « i » sont deux petits plots.

| Fond | Fichier |
|---|---|
| Blé pâle (à préférer) | [`logo-et-nom-fond-ble.svg`](identite/logo-et-nom-fond-ble.svg) |
| Blanc | [`logo-et-nom-fond-blanc.svg`](identite/logo-et-nom-fond-blanc.svg) |
| Violet | [`logo-et-nom-fond-violet.svg`](identite/logo-et-nom-fond-violet.svg) |
| Une seule couleur (tampon, gravure) | [`noir`](identite/logo-une-couleur-noir.svg), [`blanc`](identite/logo-une-couleur-blanc.svg) |

Ne pas l'étirer, le pencher, changer ses couleurs ni ajouter d'ombre. Laisser autour un vide au moins égal au quart de sa hauteur.
Dans le code : `<Logo titre={NOM_PRODUIT} />` (`src/composants/Logo.tsx`).

## Les couleurs

| Nom | Code | Usage | Classe |
|---|---|---|---|
| Blé pâle | `#F7EBCB` | en-tête, icône, boutons secondaires | `creme`, `marine-pale` |
| Lavande | `#6C5BB5` | plot gauche du logo | |
| Lavande soutenue | `#5E4DA8` | bouton principal, liens | `marine` |
| Blé | `#E0A526` | plot droit du logo, accent : onglet actif, action flottante | `corail` |
| Violet | `#3B2C7D` | croisement du logo, menus, texte posé sur le blé | `dock`, `marine-fonce` |
| Violet trajet | `#5A3FD0` | itinéraire et position | `route` |
| Encre | `#261C52` | textes | `texte` |

Les classes gardent leurs anciens noms (`marine`, `corail`) pour ne pas casser le travail des autres. Valeurs : `src/app/globals.css` et `src/client/couleurs.ts`.

**Couleurs d'urgence, réservées aux incidents :** rouge `#C8171E` danger, orange `#DB5F0A` à vérifier, vert `#1F9D55` réparé ou peu urgent. Toujours avec un mot, un chiffre ou une icône. L'orange est volontairement soutenu pour ne pas se confondre avec le blé : ne jamais poser d'accent blé sur la carte. Jamais de bouton rouge, sauf pour supprimer ou quitter.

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
