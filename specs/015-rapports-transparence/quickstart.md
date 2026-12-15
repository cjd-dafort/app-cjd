# Quickstart : Rapports, subventions et transparence (SPEC 015)

Guide de validation de bout en bout. Contrat : `contracts/reports-api.yaml` ; modèle : `data-model.md`.

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d          # PostgreSQL, Mailpit
cd api && ./mvnw spring-boot:run                        # applique V015__reports.sql
cd web && npm run start:admin                           # backoffice, port 4300
cd web && npm run start:site                            # site, port 4200
CJD_API_URL=http://localhost:8080 node scripts/seed-demo.mjs   # caisse sur trois mois, subventions et synthèse de démo  # SPEC 025 : remplacé par CJD_DEMO_MODE=true
```

Comptes : un administrateur A, un second administrateur B, un trésorier T, un éditeur E (invitations SPEC 001, ou données de démonstration).

## Scénarios

### 1. Bilan d'exercice (US1, SC-001)

1. T saisit pour l'exercice en cours : une recette « Don » de 2 000 MRU sur Espèces, une dépense « Transport » de 1 500 MRU (validée par A), une dépense de 700 MRU laissée « À valider », un transfert Espèces → Banque de 500 MRU, une recette de 300 MRU annulée par A.
2. T ouvre `/reports`. **Attendu** : Recettes 2 000, Dépenses 1 500, Résultat +500, « 1 opération à valider exclue », « Exercice non clôturé » ; barre de septembre (ou du mois courant) 2 000 / 1 500 ; ligne Espèces avec le transfert en sortie, total sans le transfert.
3. Test automatisé : `AnnualReportPropertyTest` (500 opérations aléatoires, totaux = somme des opérations validées non annulées, temps < 3 s).

### 2. Subvention et rattachement (US2)

1. T crée « Bailleur X », 500 000 MRU, période de l'exercice. Il rattache une recette de 250 000 et une dépense validée de 80 000 depuis le détail de chaque opération (`/cash/:id`, champ « Subvention / Action »).
2. **Attendu** : liste « Subventions » : « Reçu 250 000 · dépensé 80 000 (32 %) · reste 170 000 MRU » ; la dépense validée a gardé montant, date, compte, catégorie et justificatif ; l'historique du rattachement montre T.
3. Rattacher une dépense de 450 000 MRU de plus. **Attendu** : « Dépassement de 30 000 MRU ».
4. Joindre une convention PDF ; E reçoit 403 sur `GET /api/admin/grants/{id}/agreement`, une requête sans session reçoit 401.
5. Tenter de supprimer la subvention. **Attendu** : 409 « Clôturez la subvention » ; « Clôturer » fonctionne.

### 3. Rapport bailleur (US3)

1. Depuis la subvention, « Rapport ». **Attendu** : en-tête (accordé, reçu, dépensé, reste, à recevoir), les opérations rattachées avec leur référence de justificatif, totaux par catégorie.
2. « Exporter » : CSV avec les mêmes lignes ; « Imprimer » ouvre `/reports/grants/:id/print`, mise en page sans la coque.

### 4. État des cotisations (US4)

1. Ouvrir l'état des cotisations de l'exercice. **Attendu** : compteurs égaux à ceux de `/dues` ; « Version publique » : aucun nom (test : la réponse et l'impression ne contiennent aucun nom de membre).

### 5. Exports de l'AG (US5)

1. « Bilan de l'AG · PDF » : page d'impression, signatures, mention provisoire ; « Journal des opérations · Excel » : CSV de la caisse filtré sur l'exercice ; « Cotisations par membre · Excel » : export SPEC 022.
2. **Attendu** : chaque export apparaît au journal d'activité.

### 6. Synthèse publique (US6, SC-002 à SC-004)

1. Sans synthèse : `GET /api/public/transparency?lang=fr` → 404 ; `/fr` n'a ni section ni lien « Transparence » ; `sitemap.xml` sans `/fr/transparence`.
2. A ouvre « Transparence sur le site » → éditeur pré-rempli (groupes de la maquette, catégories « aux élèves » cochées, textes FR proposés, textes et intitulés AR `[À CONFIRMER]`).
3. « Aperçu » : la section s'ouvre avec le bandeau « Aperçu — non publié ».
4. « Publier » (FR seulement) : dans la minute, `/fr` montre la section conforme à Site-Transparence (mobile) et Site-Transparence-Desktop ; `/ar` ne la montre pas ; `/fr/transparence` est imprimable et listé dans `sitemap.xml`.
5. Compléter l'arabe, « Republier » : `/ar` montre la section en RTL, chiffres occidentaux.
6. T saisit une nouvelle recette. **Attendu** : la section publique ne change pas ; l'écran Rapports indique « Chiffres modifiés depuis la publication ».
7. « Dépublier » : section, lien et entrée du plan du site disparaissent dans la minute.
8. Test automatisé `PublicTransparencyPrivacyTest` : ni la réponse publique ni le HTML rendu ne contiennent un nom de membre, un bénéficiaire, un libellé ou un montant d'opération, une référence de convention.

## Commandes de vérification

```bash
cd api && ./mvnw verify
cd web && npm run build && npm test
cd web && npx playwright test e2e/reports.spec.ts e2e/transparency.spec.ts   # projets mobile (390 px) et desktop (1440 px)
```
