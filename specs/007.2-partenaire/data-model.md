# Data model — SPEC 007.2

Une migration, `V022_2__grant_partner_reference.sql` ; aucune colonne ajoutée ni retirée.

- Les `grant_funding.partner_id` sans partenaire sont mis à `NULL`, puis la référence
  `grant_funding_partner` (`REFERENCES partner(id) ON DELETE SET NULL`) est posée.
- Suppression d'un partenaire : la base met `partner_id` à `NULL` ; `funder` et la version de la subvention sont
  inchangés.
- Écriture d'un `partner_id` supprimé entre-temps : refusée par la base, rendue en erreur 400 sur `partnerId`.
- N-1 : l'ancienne API n'écrit que des partenaires existants. Le numéro 022.2 dépasse toutes les migrations livrées :
  elle l'ignore comme « future ».
