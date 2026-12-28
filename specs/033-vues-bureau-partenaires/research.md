# Research — SPEC 033

## R1 — Listes
Décision : `ui-data-list` + `ListState` avec filtrage en mémoire, comme les comptes (031) : quelques dizaines de lignes,
les routes existantes suffisent. Alternative écartée : pagination serveur.

## R2 — Déplacement à la poignée
Décision : l'ajouter à `ui-data-list` (entrée `movable`, sortie `moved {id, target, after}`), actif seulement trié par
ordre croissant et sans recherche ; flèches haut/bas sur la poignée ; glisser au pointeur avec `@angular/cdk/drag-drop`.
Alternative écartée : une seconde table propre au bureau.

## R3 — Annulation (8 s)
Décision : `UndoToast` existant ; « Annuler » fait l'action inverse. Fiche : `PUT` des valeurs précédentes avec la
version rendue. Ordre : `PUT …/order` avec l'ordre précédent. Passage groupé : une route `PUT …/board-members/status`,
en une transaction, qui accepte l'ordre à rétablir.

## R4 — Recadrage
Le recadrage appartient au média et serait publié aussitôt. Décision : la fiche garde la zone choisie et ne l'envoie
(`PATCH` du média) qu'à « Enregistrer », avant le membre. `ui-media-crop-page` (planche
`BO-PC-Recadrage`) reprend la géométrie de `ui-media-crop` en page à côté du menu, avec un aperçu projeté (« La section
entière », « Taille réelle ») ; `ui-media-crop` reste la fenêtre des autres recadrages. Alternative écartée : stocker le cadrage sur le membre
(second système de recadrage).

## R5 — Saisie partielle depuis le téléphone
`termYears` absent = inchangé, chaîne vide = effacé : l'écran du téléphone, qui ne le connaît pas, ne l'efface pas.

## R6 — Export
`common.listing` (`ListWorkbook`, `ListPdf`), `POST …/export.{xlsx,pdf}` avec les identifiants affichés, inscrit au
journal, comme `UserExportService`.

## R7 — Compatibilité N-1
Colonne ajoutée et contrainte `NOT NULL` levée : l'ancienne version lit et écrit toujours. Au retour arrière, une
fonction vide s'affiche vide.
