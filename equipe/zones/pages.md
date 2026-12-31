# Pages d'information et textes

Démo pas à pas, sources, confidentialité, « et après », README et documentation.

## Les fichiers importants
- `src/app/page.tsx` et `src/app/accueil/` : la page d'accueil du site (plan redessiné par `scripts/accueil/carte.ts`)
- `src/app/demo/page.tsx` : le scénario de démonstration
- `src/app/sources/page.tsx` : données et licences
- `src/app/confidentialite/page.tsx` : vie privée
- `src/app/et-apres/page.tsx` : la suite du projet
- `LANCER.md` : la notice pour voir le site, avec les dessins de `docs/dessins/`
- `docs/DECISIONS.md` : chaque choix et sa raison

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Des pages de texte, sans lien avec la base. La mise en page vient de `PageInfo` (zone design).

## À ne pas casser
- Ne rien annoncer comme fait si c'est simulé.
- Pas de « les premiers » ni « les seuls », pas de logo de la Ville.
- La page démo a 13 étapes, vérifiées par un test.

## Vérifier
```bash
npx playwright test pages-info
```
