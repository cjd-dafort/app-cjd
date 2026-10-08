# Quickstart — validation de la SPEC 001

Guide de validation de bout en bout. Contrat : [contracts/auth-api.yaml](contracts/auth-api.yaml) ; modèle : [data-model.md](data-model.md).

## Prérequis
- Services de dev : PostgreSQL 18 et Mailpit (`docker compose -f infra/compose.dev.yml up -d`) ; Mailpit : <http://localhost:8025>.
- API : `cd api && ./mvnw spring-boot:run` ; backoffice : `cd web && npm run start:admin` (<http://localhost:4300/admin/>).
- Si les ports 5432 / 8080 sont pris, voir `docs/demarrage.md` (étape 4).

## Amorçage du premier administrateur (clarification 3)
Insertion manuelle, **hors migrations commitées** ; remplacer l'adresse fictive par celle du bureau, jamais dans le dépôt :

```sql
-- id : UUID quelconque en développement ; UUID v7 conseillé en production
INSERT INTO utilisateur (id, email, nom, role, statut, created_at, updated_at)
VALUES (gen_random_uuid(), 'admin@exemple.test', 'Administrateur de test', 'ADMIN', 'ACTIF', now(), now());
```

Puis se connecter par lien magique : le mail arrive dans Mailpit.

## Parcours à dérouler à la main
1. **Lien magique (US1)** : `/admin/connexion` → saisir l'adresse → « Vérifiez votre boîte e-mail » → ouvrir le lien dans Mailpit (même sur un autre navigateur) → tableau de bord. Rouvrir le même lien → message « demandez un nouveau lien ».
2. **Adresse inconnue** : même écran, aucun e-mail dans Mailpit.
3. **Mot de passe (US2)** : définir un mot de passe (≥ 10 caractères), se déconnecter, se reconnecter avec ; essayer un mauvais mot de passe 5 fois → refus 15 min ; « Mot de passe oublié ? » → lien → formulaire de changement.
4. **Invitation (US3)** : en administrateur, inviter un Éditeur → e-mail → se connecter avec l'invitation → pas d'entrée « Paramètres » ; ouvrir directement l'URL des utilisateurs → « Accès réservé aux administrateurs ».
5. **Désactivation** : désactiver l'Éditeur pendant sa session → sa session est fermée immédiatement ; tenter de désactiver le seul administrateur → refus.
6. **Invitation expirée** : renvoyer l'invitation d'un compte « Invité » → l'ancien lien ne fonctionne plus.

## Vérification automatisée

```bash
cd api && ./mvnw verify          # unitaires + intégration Testcontainers + Modulith
cd web && npm run build && npm test
cd web && npx playwright test    # parcours P1 (lien magique, mot de passe, invitation)
```

## Correspondance scénario d'acceptation → test

| Scénario | Test (nom indicatif) |
|---|---|
| US1.1 | `unCompteActifRecoitUnLienDeConnexion()` |
| US1.2 | `uneAdresseInconnueRecoitLaMemeReponseSansEmail()` |
| US1.3 | `unLienValideOuvreLaSession()` |
| US1.4 | `unLienUtiliseOuExpireEstRefuse()` |
| US2.1–2.2 | `lesBonsIdentifiantsOuvrentLaSession()` · `desIdentifiantsIncorrectsDonnentUnMessageUnique()` |
| US2.3 | `cinqEchecsBloquentLaConnexionQuinzeMinutes()` |
| US2.4 | `leLienDeReinitialisationAmeneAuChangementDeMotDePasse()` |
| US3.1 | `lAdministrateurInviteUnMembreAvecUnLienDeSeptJours()` |
| US3.2 | `unEditeurNePeutPasAccederAuxRoutesReservees()` (403) |
| US3.3 | `desactiverUnCompteFermeSesSessions()` |
| US3.4 | `onNePeutPasDesactiverLeDernierAdministrateur()` |
| US4.1–4.2 | `laDeconnexionDetruitLaSession()` · `changerLeMotDePasseFermeLesAutresSessions()` |
| Cas limites | `seulLeDernierLienDemandeEstValable()` · `unLienEstAccepteSurUnAutreAppareil()` · `uneSessionInactiveTrenteJoursExpire()` · `lEmailEstNormalise()` · `uneInvitationRenvoyeeAnnuleLAncienne()` |
| SC-002 | `toutesLesRoutesAdminRefusentUneRequeteSansSession()` (énumère les routes) |
| SC-003 | `unEditeurNAtteintAucuneFonctionReserveeALAdministrateur()` |
| SC-001 | Playwright : parcours lien magique sur viewport 390 px, mesure < 1 min |
| FR-010 | `chaqueActionSensibleEstJournalisee()` |

## Résultat attendu
`./mvnw verify` et `npm run build && npm test` verts ; parcours manuels 1 à 6 conformes ; aucun e-mail réel ni secret dans le dépôt.
