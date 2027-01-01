# Tasks: Photo de la carte de membre (021.2)

## API
- [x] T001 Tests d'intégration `members/MemberPhotoTests` (US1-US3, limites, « Ancien », anonymisation, 401/403)
- [x] T002 Migration `V039__member_photo_original.sql`
- [x] T003 `Member`, `MemberPhotoUndo`, `MemberPhotoService` : original, cadrage 4:5, 5 Mo, annulation
- [x] T004 Routes `original`, `framing`, `undo` dans `MemberController`
- [x] T005 Purge planifiée de l'état précédent ; effacement à l'anonymisation et à la suppression

## Composants `ui`
- [x] T006 Format 4:5 dans `Ratio` et `ui-media-crop-page` (test)
- [x] T007 Cadrage de la photo dans `ui-membership-card` pour l'aperçu en direct (test, axe)

## Backoffice
- [x] T008 `cards.service` : nouvelles routes
- [x] T009 US1-US3 téléphone : `bo-photo-sheet` (choix, recadrage, suppression, erreurs) et tests
- [x] T010 US1-US3 ordinateur : page de recadrage, « Retirer » annulable, messages, et tests
- [x] T011 `web/e2e/card-photo.spec.ts` (mobile et ordinateur, sans débordement)

## Fin
- [x] T012 `./mvnw verify`, `npm run build && npm test`, E2E affectés
- [ ] T013 Revues, PR, CI
