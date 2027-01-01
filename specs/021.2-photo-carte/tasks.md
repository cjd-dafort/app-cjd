# Tasks: Photo de la carte de membre (021.2)

## API
- [ ] T001 Tests d'intégration `members/MemberPhotoTests` (US1-US3, limites, « Ancien », anonymisation, 401/403)
- [ ] T002 Migration `V039__member_photo_original.sql`
- [ ] T003 `Member`, `MemberPhotoUndo`, `MemberPhotoService` : original, cadrage 4:5, 5 Mo, annulation
- [ ] T004 Routes `original`, `framing`, `undo` dans `MemberController`
- [ ] T005 Purge planifiée de l'état précédent ; effacement à l'anonymisation et à la suppression

## Composants `ui`
- [ ] T006 Format 4:5 dans `Ratio` et `ui-media-crop-page` (test)
- [ ] T007 Cadrage de la photo dans `ui-membership-card` pour l'aperçu en direct (test, axe)

## Backoffice
- [ ] T008 `cards.service` : nouvelles routes
- [ ] T009 US1-US3 téléphone : `bo-photo-sheet` (choix, recadrage, suppression, erreurs) et tests
- [ ] T010 US1-US3 ordinateur : page de recadrage, « Retirer » annulable, messages, et tests
- [ ] T011 `web/e2e/card-photo.spec.ts` (mobile et ordinateur, sans débordement)

## Fin
- [ ] T012 `./mvnw verify`, `npm run build && npm test`, E2E affectés
- [ ] T013 Revues, PR, CI
