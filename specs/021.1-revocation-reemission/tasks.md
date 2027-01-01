# Tasks — SPEC 021.1

## Phase 1 — API

- [X] T001 Tests `CardRevocationTests` : précision enregistrée, trop longue (422), absente du public ; auteur et code dans l'historique (US1-3, US1-6)
- [X] T002 Migration `V038__card_revocation_note.sql`, `MembershipCard.revoke(reason, note, …)`, `CardService`, `RevokeRequest`, `CardDto` (`revocationNote`, `revokedByName`)
- [X] T003 Tests d'annulation (`CardGenerationTests`) : 204 puis public `NOT_FOUND`, numéro conservé, journal ; 409 après le délai, autre auteur, carte vérifiée, réémise, après révocation ; 401 et 403 (US3-7)
- [X] T004 `CardService.cancelGeneration`, `DELETE /api/admin/cards/{id}`
- [X] T005 `Eligibility.dueSummary` et son test (US3-5)

## Phase 2 — Front

- [X] T006 `cards.models.ts`, `cards.service.ts` : motifs, précision, annulation, nouveaux champs
- [X] T007 Tests `card-panel.spec.ts` : un par scénario US1 à US4
- [X] T008 `card-panel` : carte à retourner au toucher (téléphone), onglets (ordinateur), « QR à venir », quatre états sur les deux formats
- [X] T009 `card-panel` : confirmation de révocation et de réémission (feuille au téléphone, fiche sur ordinateur), Échap
- [X] T010 `card-panel` : messages (FR-008) par `UndoToast`, « Annuler » après génération
- [X] T011 E2E `cards-revoke`, `cards-generate`, `cards-deliver` mis à jour, mobile et desktop, sans défilement horizontal

## Phase 3 — Fin

- [X] T012 `./mvnw verify`, `npm run build && npm test`, E2E affectés
- [X] T013 Revues (`revue-spec`, `revue-securite`, `revue-a11y-rtl`, `verification-maquette`), corrections, PR
