# Recherche

## R-01 — Publier exactement ce qui est affiché
- **Décision** : l'éditeur renvoie `figuresToken`, empreinte SHA-256 de l'instantané calculé (chiffres, bailleurs, textes, langues). `publish` l'exige avec `version`, recalcule et répond 409 `FIGURES_CHANGED` si elle diffère.
- **Pourquoi** : `version` protège les réglages, pas la caisse, qui change sans toucher à la synthèse.
- **Écarté** : renvoyer les chiffres depuis le navigateur (il pourrait les modifier) ; verrouiller la caisse.

## R-02 — Exercice clôturé
- **Décision** : clôturé quand la date du jour dépasse le 31 août de l'exercice. `TransparencyService.publish` refuse sinon avec 422 `YEAR_OPEN` ; `status.closed` informe l'écran.
- **Pourquoi** : règle déjà en place (décision n° 28) ; aucun acte de clôture n'existe.
- **Conséquence** : une synthèse en cours déjà publiée reste en ligne et peut être dépubliée.

## R-03 — « Republier » depuis Rapports
- **Décision** : le bouton de la carte ouvre l'écran au lieu de publier directement.
- **Pourquoi** : FR-004 exige une confirmation sur des chiffres vus.

## R-04 — Écran
- **Ordinateur** : deux colonnes comme la planche. À gauche, exercice, phrase, bailleurs, puis confirmation dans la colonne. Des onglets « Publication », « Postes », « Textes » remplacent son contenu, avec défilement interne au panneau. À droite, le résumé « Aperçu sur le site ».
- **Téléphone** : colonne de la planche, réglages repliés sous le résumé, barre d'action fixe, confirmation en feuille basse.
- **Phrase de résultat** : montant calculé affiché, suite modifiable (`texts.fr.remaining` ou `remainingNone`).
- **Enregistrement** : « Publier sur le site » enregistre d'abord les modifications, puis ouvre la confirmation.

## R-05 — Données
- **Décision** : aucune migration. Les cases inversent `hiddenFunders`, déjà stocké ; rien sur les donateurs.
