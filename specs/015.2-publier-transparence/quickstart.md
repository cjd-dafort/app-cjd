# Vérification

1. Lancer la démonstration locale (skill `demo-local`), se connecter en administrateur.
2. Rapports → « Modifier la synthèse » : choisir l'exercice clôturé ; comparer aux deux planches (390 et 1440 px).
3. Décocher un bailleur, « Publier sur le site », « Retour », puis publier : `/fr/transparence` ne le cite pas.
4. Ouvrir la confirmation, modifier une dépense de l'exercice dans un autre onglet, confirmer : refus et nouveaux chiffres.
5. Choisir l'exercice en cours : la publication n'est pas proposée.
6. Journal d'activité : publication, puis dépublication.

Tests : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; `npx playwright test transparency`.
