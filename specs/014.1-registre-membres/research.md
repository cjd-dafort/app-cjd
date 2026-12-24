# Recherche

- **Numéro CJD** : Decision : colonne existante, affichée `CJD-0042` ou « Sans numéro ». Rationale : SPEC 021 FR-001
  l'attribue à la première carte. Alternative écartée : l'attribuer à la création (changerait la SPEC 021).
- **Recherche** : filtre local conservé à l'écran (SC-001) ; `q` côté API pour le contrat de l'entrée technique.
- **xlsx** : `fastexcel`, cellules de texte typées (pas d'injection de formule).
- **Carte sur la fiche** : lue par la route existante `/api/admin/members/{id}/card` ; `members` ne dépend pas de `cards`.
