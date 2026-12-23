# Data model — SPEC 007.2

Aucune migration. Tables `partner` (V007) et `grant_funding` (V015) inchangées.

- Suppression d'un partenaire : `grant_funding.partner_id` passe à `NULL` ; `funder` inchangé.
