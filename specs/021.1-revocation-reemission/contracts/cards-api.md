# Contrat — écarts à specs/021-cartes-membre/contracts/cards-api.md

- `POST /api/admin/cards/{id}/revoke` (ADMIN) : corps `{ "reason": "LOST|LEFT_CLUB|ERROR", "note": "…"? }`.
- `DELETE /api/admin/cards/{id}` (ADMIN, TREASURER) : annule la génération. 204 ; 404 inconnue ; 409 (`detail` = raison)
  hors des règles de data-model.md ; 401 sans session ; 403 Éditeur.
- `GET /api/admin/members/{id}/card` : les cartes de `history` portent `revocationNote`, `revokedByName` et, pour les
  cartes révoquées, `verificationCode` ; `eligibility` porte `dueSummary` (« En retard · doit sept. et oct. »,
  « Partiel · reste 200 MRU sur oct. », nul sinon).
