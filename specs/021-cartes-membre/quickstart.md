# Quickstart — valider la SPEC 021 de bout en bout

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run      # données de démo (SPEC 025)
cd web && npm run start:admin                           # 4300
cd web && npm run start:site                            # 4200
```

Comptes : un Administrateur, un Trésorier, un Éditeur (données de démo). Un barème de cotisation défini pour l'exercice en cours, un membre à jour (A), un membre en retard (B), un membre sans photo (C).

## Scénarios

| # | Étapes | Résultat attendu | Spec |
|---|---|---|---|
| 1 | Trésorier → Finances › Cartes de membre → membre A → « Générer la carte » | Numéro `CJD-NNNN`, code `XXXX-XXXX-XXXX`, validité 31 août ; PDF (2 pages) et PNG téléchargeables | US1-1/2 |
| 2 | Ouvrir la carte du membre B | Bouton désactivé, raison « Cotisation de … due : … MRU », lien vers l'encaissement | US1-3 |
| 3 | Membre C : ajouter une photo carrée, regénérer l'aperçu | Initiales avant, photo après | US1-4 |
| 4 | « Envoyer sur WhatsApp » au téléphone (390 px, partage natif) puis sur ordinateur | Partage avec le PNG ; sur ordinateur PNG téléchargé + WhatsApp Web prérempli (FR, puis AR) | US2-1/2 |
| 5 | Sélectionner 12 cartes → « Imprimer une planche » | PDF A4 de 4 pages (rectos 10, versos 10 miroir, rectos 2, versos 2), traits de coupe | US2-3 |
| 6 | Scanner le QR de la carte A (ou ouvrir `/v/<code>`) en FR puis en AR | « Carte valide », photo, nom, numéro, catégorie, « valable jusqu'au 31 août … » ; RTL en AR | US3-1/5 |
| 7 | `/fr/verifier`, saisir le code en minuscules sans tirets avec `O` pour `0` | Même résultat | US3-3 |
| 8 | Saisir un code inventé | « Carte introuvable » + invitation à contacter le club | US3-4 |
| 9 | Administrateur : révoquer la carte A (motif « Perdue ») puis la vérifier | « Carte révoquée », sans photo | US4-1 |
| 10 | Réémettre une carte puis vérifier l'ancienne | « Carte remplacée par une carte plus récente » ; même numéro de membre | US4-2 |
| 11 | Passer un membre porteur d'une carte à « Ancien » | Sa carte est révoquée, motif « Départ du club » | US4-3 |
| 12 | Trésorier : `POST /api/admin/cards/{id}/revoke` | 403 | US4-4 |
| 13 | Éditeur : ouvrir `/admin/cards` et appeler `/api/admin/cards` | Entrée absente du menu, 403 | US5 |
| 14 | 21 vérifications en une minute depuis la même IP | 21ᵉ : « Réessayez dans une minute » | Edge case |
| 15 | Avancer l'horloge après le 31 août (test) | « Carte expirée » | Edge case |

## Tests automatisés

```bash
cd api && ./mvnw verify                 # dont *Card*IT (Testcontainers) et ModulithTests
cd web && npm run build && npm test     # Vitest admin, site, ui
cd web && npx playwright test cards     # E2E 390 px et 1440 px
```
