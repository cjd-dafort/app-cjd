# Data model

`membership_card` : + `revocation_note varchar(200) NULL`.

- Révocation : `reason` obligatoire, `note` facultative (rognée ; vide = NULL ; > 200 = 422).
- Annulation de génération (suppression) : carte `ACTIVE`, `issued_by` = appelant, moins de 13 s, jamais vérifiée,
  aucune carte ne la désigne par `replaced_by`, aucune carte `REVOKED` du membre sur l'exercice.
