# Quickstart — validation de la SPEC 007

**Prérequis** : `docker compose -f infra/compose.dev.yml up -d` ; `cd api && ./mvnw spring-boot:run` ;
`cd web && npm run start:admin` (4300) et `npm run start:site` (4200) ; un compte ADMIN et un compte EDITOR (SPEC 001).

**Vérifications automatiques** : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; Playwright
`board.spec.ts` en mobile (390 px) et desktop (1440 px).

| Scénario (spec) | Vérification | Test |
|---|---|---|
| US1-1 ajout d'un membre | POST puis `GET /api/public/team?lang=fr` et `ar` | `BoardMemberTests`, `board.spec.ts` |
| US1-2 nom ou fonction FR manquants | 400 par champ, rien d'enregistré | `BoardMemberTests` |
| US1-3 réordonner | `PUT /order` puis site | `BoardMemberTests`, e2e (glisser, boutons, clavier) |
| US1-4 « Ancien » et retour « Actif » | statut, liste « Anciens membres » | `BoardMemberTests` |
| US1-5 initiales | rendu `cjd-team` sans portrait | `cjd-team.spec.ts` |
| US1-6 portrait 1:1 | rendu recadré | `board-member-form.spec.ts` |
| US2-1/2/3 partenaire, lien, nouvel onglet | rendu `cjd-partners` | `PartnerTests`, `cjd-partners.spec.ts` |
| US2-4 masqué | `visible=false` absent du public | `PartnerTests` |
| US2-5 lien invalide | 400 (`javascript:`, `ftp:`, sans hôte) | `TeamValidationTests` |
| US3-1/4 publics, repli interdit | rendu FR et AR | `AudienceTests`, `cjd-audiences.spec.ts` |
| US3-2/3 éditeur en lecture seule | 403 sur `PUT` ; pas de POST/DELETE | `TeamAuthorizationTests` |
| US4-1/2/3 suppression ADMIN | 403 éditeur, 204 admin, confirmation | `TeamAuthorizationTests`, e2e |
| Concurrence (FR-009) | deux `PUT` sur la même version → 409 avec auteur et heure | `BoardMemberTests` |
| SC-005 aucun repli de langue | pages FR et AR | e2e |
| SC-003 largeurs / axe | 360 → 1920 px, axe FR et AR | `widths.spec.ts`, axe |
