# À reprendre

Points bloqués après plusieurs essais, avec la solution de repli utilisée.

(Rien pour l'instant.)
- **Détection automatique des plaques** : non faite (pas de modèle léger à licence compatible trouvé). Remplacée par « Masquer une zone ».
- **Essai réel Gemini / Mistral** : non fait, aucune clé dans `.env`. Les deux modules sont testés avec des réponses simulées (`tests/ia/fournisseurs.test.ts`). Pour essayer : renseigner `IA_FOURNISSEUR`, la clé et le nom du modèle dans `.env`, puis signaler avec une vraie photo.
- Pour l'essai réel : `npm run ia:essai -- C:\chemin\photo.jpg --sans-visage` (une photo sans visage ni plaque ; un seul appel, payant chez Mistral).
