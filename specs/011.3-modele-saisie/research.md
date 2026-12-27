# Research — 011.3

## R-01 Saisie non enregistrée
- Decision : une interface `HasUnsavedChanges { hasUnsavedChanges(): boolean }`, une garde `unsavedChangesGuard` (`canDeactivate`) qui ouvre `bo-confirm-dialog` (« Continuer » par défaut, « Abandonner »), et un écouteur `beforeunload`. La garde laisse passer quand la session a expiré (`session.user()` nul).
- Rationale : l'intercepteur met `user` à nul avant de rediriger vers la connexion.
- Alternative écartée : suivre les formulaires globalement (fragile avec les saisies hors `ReactiveForms`).

## R-02 Fiche à côté d'une liste
- Decision : avertissement en bas de la fiche (`role="alert"`, planche `BO-PC-Validation`), avant de changer de ligne, d'onglet, de page ou de fermer. La fiche retient la cible et l'applique sur « Abandonner ».
- Rationale : la planche le dessine dans la fiche, pas en boîte de dialogue.

## R-03 Message « Annuler »
- Decision : composant présentationnel `ui-toast` + service `UndoToast` (admin) affiché par la coque, donc conservé d'un écran à l'autre. Bas d'écran centré, fond encre, bouton à filet or (planches PC). 8 s avec annulation, 3,2 s sans. Survol et focus suspendent le décompte. Zone `role="status"` toujours présente.
- Au téléphone (non dessiné) : au-dessus de la barre d'onglets, sur la largeur moins 16 px, bouton de 44 px.

## R-04 Annulation d'une validation
- Decision : opération inverse côté API, jamais d'envoi différé. Délai serveur : 8 s + 5 s de marge depuis `decided_at`, horloge applicative.
- La base refuse aujourd'hui toute modification d'une opération validée (`cash_transaction_guard`) : une nouvelle migration autorise **seulement** `VALIDATED → PENDING` quand aucune autre colonne que `status`, `decided_by`, `decided_at`, `version` ne change. Le délai et l'auteur restent contrôlés en Java (l'horloge des tests diffère de `now()`).
- Alternative écartée : contre-passation (laisse deux écritures pour une erreur de clic, contraire à la spec d'entrée).
- La base borne aussi le délai à une minute (`V022_10`) : garde de dernier recours, plus large que les 13 s de l’API.

## R-05 Refus
- Decision : l'étape de motif existante de `transaction-detail` devient la confirmation : titre nommant la dépense, conséquence, bouton « Refuser la dépense ». Les motifs prédéfinis de `BO-PC-Validation` relèvent du lot 035.

## R-06 Échap
- Decision : chaque couche traite Échap et arrête la propagation ; les `<dialog>` natifs le font déjà. L'avertissement se ferme (= « Continuer ») avant l'étape de la fiche, puis la fiche.

## R-07 Raison d'un bouton désactivé
- Decision : `aria-disabled` (le bouton reste atteignable au clavier) + texte visible relié par `aria-describedby`.

## R-08 Paramètres (planche `BO-PC-Parametres`)
- « Non enregistré », « Annuler », raison à gauche des boutons (« Aucune modification », « E-mail à corriger », « Tout est enregistré »).
- `BO-Mobile-Parametres` ne dessine que « Enregistrer » : « Annuler » et la raison sont ajoutés au-dessus, dans la barre collante (constitution II).

## Dépendances
Aucune nouvelle.
