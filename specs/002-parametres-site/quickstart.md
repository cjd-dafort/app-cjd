# Quickstart — validation de la SPEC 002

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d         # PostgreSQL, Mailpit
cd api && ./mvnw spring-boot:run                      # applique V002__parametres.sql
cd web && npm run start:admin                         # http://localhost:4300/admin/
```

Un compte administrateur actif (amorçage : quickstart de la SPEC 001) et un compte Éditeur.

## Parcours manuel

1. **Base vide** : `curl 'localhost:8080/api/public/parametres?lang=fr'` → `don_bankily` et `don_masrvi` portent
   `repere` (`[NUMÉRO BANKILY]`, `[NUMÉRO MASRVI]`), `youtube` est absent, `email_destinataire_messages` aussi.
2. Se connecter en administrateur, ouvrir `/admin/parametres` : le badge indique « 15 champs à compléter ».
3. Saisir un numéro Bankily valide (ex. un numéro de test commençant par 2, 3 ou 4), enregistrer : le badge passe à 14.
4. Refaire avec `12 34` → refus « Le numéro doit contenir 8 chiffres », rien d'enregistré, saisie conservée.
5. Relire l'API publique **dans la minute** : `valeur` = 8 chiffres, `affichage` = `XX XX XX XX`.
6. Saisir `+222 22-33-44-55` → stocké `22334455`.
7. Saisir un lien Facebook sans schéma → stocké avec `https://` ; saisir ce lien dans LinkedIn → avertissement, enregistré.
8. Vider `facebook`, enregistrer → repère rétabli, badge +1. Renseigner `youtube`, puis le vider → disparaît de l'API publique.
9. Téléverser un PNG (puis un fichier texte renommé `.png`, puis un fichier > 2 Mo) : le premier remplace le logo,
   les deux autres sont refusés et le logo reste.
10. Changer `email_destinataire_messages` : la table `journal` contient « … modifié » sans l'adresse ;
    changer `tel_secondaire` : le journal contient ancienne et nouvelle valeurs ; ré-enregistrer sans changement : aucune ligne.
11. Se connecter en Éditeur : `/admin/parametres` affiche « Accès réservé aux administrateurs » ; l'API répond 403.

## Automatisé

```bash
cd api && ./mvnw verify                    # unitaires + Testcontainers + Modulith
cd web && npm run build && npm test        # Vitest
cd web && npx playwright test parametres   # parcours P1
```

## Correspondance scénarios → tests

Les scénarios US1-1, US1-2, US2-1, US2-2 et US3-1 sont vérifiés ici au niveau de l'API, du composant et des fonctions de format ; leur vérification de bout en bout (pages du site, envoi d'e-mail) relève des SPEC 004, 008 et 009.

| Scénario / exigence | Test (nom indicatif) |
|---|---|
| US1-1, FR-003 | `unNumeroBankilyVideAfficheSonRepereSurLApiPublique` |
| US1-2, FR-004 | `unNumeroEnregistreEstVisibleSurLApiPubliqueImmediatement` (cache vidé) ; E2E Playwright « saisir → lire » |
| US1-3, FR-007 | `unNumeroSansHuitChiffresEstRefuseEtRienNEstEcrit` ; tests unitaires du normaliseur |
| US1-4 | `unNumeroMasrviVideAfficheSonRepere` |
| US1-5, FR-014 | composant `numero-don` : texte groupé, copie sans espaces, confirmation FR et AR, cible ≥ 44 px |
| US2-1, FR-010 | `lePremierTelephoneAlimenteLeLienWhatsApp` (helper `lienWhatsApp`) ; lien masqué si vide |
| US2-2 | `youtubeVideEstAbsentDeLApiPublique` |
| US2-3 | `unChampObligatoireVideAfficheSonRepere` (e-mail public) |
| US2-4, FR-008 | `uneUrlSansSchemaEstCompleteeEtUnDomaineIncoherentDonneUnAvertissement` |
| US3-1, FR-011, FR-013 | `ParametresApi.destinataireMessages` renvoie la nouvelle adresse ; `lAdresseDestinataireNApparaitJamaisDansLApiPublique` — l'envoi lui-même : SPEC 009 |
| US3-2 | `uneAdresseDestinataireInvalideEstRefusee` |
| US4-1…3, FR-005 | `leCompteurCompteLesChampsVidesEtLesReperes` ; `GET /resume` ; badge dans l'écran |
| US5-1…3, FR-006 | `chaqueChampModifieProduitUneEntreeDeJournal`, `unChampSensibleNeConsignePasSesValeurs`, `aucunChangementAucuneEntree` |
| FR-001, SC-005 | `401SansSession` et `403PourUnEditeur` sur les 4 routes admin ; garde de route de l'écran |
| FR-009, SC-006 | `unLotAvecUneErreurNEcritRien` ; l'écran conserve la saisie |
| FR-012 | `nomEtSiegeSontResolusDansLaLangueDemandee` |
| Logo (cas limites) | `unLogoNonImageOuTropLourdEstRefuseEtLAncienEstConserve`, `unLogoValideEstReencodeEtRedimensionne` |
| SC-001 | Playwright à 390 px : saisie des deux numéros < 2 min (chronométré à titre indicatif) |
| SC-002 | `aucunRepereQuandTousLesObligatoiresSontRenseignes` sur la réponse publique (le contrôle sur le HTML rendu relève de la SPEC 008) |
| SC-003 | couvert par US1-2 et par la remise à zéro du cache |
| SC-004 | tests US5 |
| Fondations | `V002` rejouée sur base vide ; test « catalogue du code = lignes de la table » ; `ModulesTests` |
