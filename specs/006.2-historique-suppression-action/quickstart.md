# Quickstart — SPEC 006.2 (validation)

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run     # migration V006_2 appliquée au démarrage
cd web && npm run start:admin                            # http://localhost:4300
```

Comptes de démonstration : un administrateur, un éditeur, un trésorier (SPEC 025).

## Vérifications automatiques

```bash
cd api && ./mvnw verify          # JUnit/Testcontainers, Modulith, Spotless
cd web && npm run build && npm test
cd web && npx playwright test e2e/action-history.spec.ts   # projets mobile ET desktop
```

## Scénario → test

| Scénario (spec) | Test |
|---|---|
| US1-1 liste des versions, libellés, « En ligne » / « Non publiée » | `ActionRevisionTests.listsRevisionsNewestFirstWithRoles` ; E2E `history lists versions` |
| Enregistrement publié tel quel : non listé, conservé en base | `ActionRevisionTests.savePublishedAsIsIsHiddenButStaysStored`, `savePublishedBySomeoneElseStaysListed`, `onlyTheLastSaveBeforeAPublicationIsHidden`, `saveBeforeTheFirstPublicationStaysListed`, `saveRevertingAnEarlierChangeStaysListed`, `oldestVersionStaysListedEvenWhenPublishedAsIs` |
| US1-2 restaurer → version de travail, site inchangé | `ActionRevisionTests.restoreCopiesIntoWorkingVersionOnly` ; E2E `restore keeps site` |
| US1-3 restauration en tête + journal | `ActionRevisionTests.restoreCreatesRevisionAndActivity` |
| US1-4 publier après restauration | `ActionRevisionTests.publishAfterRestoreAddsOnlineRevision` |
| US1-5 pas de « Restaurer » sur travail / en ligne | `ActionRevisionTests.workingAndOnlineAreNotRestorable` (409) ; Vitest `action-history` |
| US1-6 trésorier / anonyme refusés | `ActionRevisionSecurityTests` (401/403 sur GET et POST) |
| US2-1 texte de confirmation | Vitest `action-editor` (variantes en ligne / brouillon, mobile / desktop) ; E2E `delete confirmation` |
| US2-2 annuler, focus rendu | Vitest `action-editor` ; E2E |
| US2-3 suppression, journal | `ActionDeletionTests.deleteRemovesRevisionsAndLogs` ; E2E |
| US2-4 photos conservées | `ActionDeletionTests.deleteKeepsMedia` |
| US2-5 éditeur refusé | test 403 existant (SPEC 006), rejoué |
| Cas limites : sans changement, identique, conflit, photo absente, pagination, compte supprimé | `ActionRevisionTests` (un test chacun) ; Vitest `revision-summary` (3 changements + « N autres ») |
| Versions initiales des actions existantes | `ActionRevisionMigrationTests` |

## Vérification manuelle (390 px puis 1440 px)

1. En éditeur : créer une action (photo et titre arabe compris, obligatoires pour publier), publier, remplacer la photo
   et publier, modifier le titre arabe et enregistrer.
2. « Historique » : quatre entrées (Version de travail · Non publiée ; Publiée · En ligne ; Publiée « Première
   publication » ; Brouillon « Création de l'action »), « Restaurer » sur les deux dernières seulement.
3. Restaurer « Première publication » : message, retour à l'éditeur, statut « Modifications non publiées » ; le site
   (`/fr`, `/ar`) montre toujours la photo publiée.
4. En administrateur : « Supprimer l'action » → texte des planches ; Annuler (focus rendu) ; Supprimer → l'action
   disparaît de la liste et du site ; la photo est dans la médiathèque ; le journal contient l'entrée.
5. Aucune barre de défilement horizontal de 360 à 1920 px ; axe sans violation.
