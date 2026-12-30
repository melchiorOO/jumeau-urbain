# IA : analyse des photos

L'analyse de la photo d'un signalement : simulation par défaut, Gemini ou Mistral avec une clé. Et la mesure de sa fiabilité.

## Les fichiers importants
- `src/ia/analyse.ts` : le seul point d'entrée, choisit le fournisseur
- `src/ia/gemini.ts`, `src/ia/mistral.ts` : un fichier par fournisseur
- `src/ia/exemples.ts` : réponses des photos d'exemple
- `src/app/dev/PanneauDev.tsx` : coller sa clé sur `/dev`
- `src/domaine/fiabilite.ts`, `src/app/mairie/PanneauImpact.tsx` : fiabilité mesurée

La liste complète des chemins est dans `equipe/zones.json`.

## Ce qui entre, ce qui sort
- Entrée `EntreeAnalyse`, sortie `ResultatAnalyse` (dans `src/ia/analyse.ts`). Tout nouveau fournisseur respecte ces deux types.

## À ne pas casser
- Une clé va dans `.env`, jamais dans le code, une issue ou une capture.
- Seule une photo déjà floutée peut partir.
- Si l'IA échoue, on revient à la simulation et on l'écrit à l'écran.
- Un essai réel peut coûter de l'argent : demande avant.

## Vérifier
```bash
npx vitest run tests/ia tests/domaine/fiabilite.test.ts
```
