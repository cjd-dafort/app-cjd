# Vérifier la 011.3

Services : skill `demo-local` (données de démonstration).

1. Paramètres : sans rien changer, « Aucune modification » ; modifier un champ, ouvrir une autre rubrique → avertissement ; « Continuer » garde la saisie ; « Annuler » → « Modifications annulées ».
2. Caisse (administrateur différent de l'auteur) : valider une dépense → « Annuler » 8 s → elle revient « À valider », journal : validation puis annulation.
3. Caisse : commencer un refus, taper un motif, cliquer sur une autre ligne → avertissement dans la fiche ; Échap le ferme, puis l'étape, puis la fiche.

Automatique : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test && npx playwright test e2e/settings.spec.ts e2e/cash.spec.ts`.
