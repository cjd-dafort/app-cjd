# Research

- **Annulation de la génération** : `DELETE /api/admin/cards/{id}`, même modèle que la caisse (011.3) : l'action est faite
  tout de suite, « Annuler » fait l'inverse ; limite serveur 13 s (8 s affichées + marge). Suppression de la ligne : la
  carte n'a existé que quelques secondes, le code devient « Introuvable », le numéro (séquence) reste au membre, le
  journal garde les deux actions. Écarté : un statut « Annulée » (nouvelle valeur de contrainte, incompatible N-1).
- **Réémission après révocation** : la génération existante (même numéro, nouveau code) ; non annulable, donc le serveur
  refuse l'annulation si le membre a une carte révoquée sur l'exercice.
- **Précision** : colonne `revocation_note varchar(200) NULL` (ajout compatible N-1), jamais exposée au public.
- **« Révoquée par »** : `UserNames.names` (module `auth`, déjà autorisé) ; absent : « [À CONFIRMER] ».
- **Motifs** : codes inchangés (`LOST`, `LEFT_CLUB`, `ERROR`), libellés de la planche ordinateur.
- **Feuille au téléphone, fiche sur ordinateur** : `wide-screen.ts` choisit ; feuille = `bo-form-dialog [sheet]`.
