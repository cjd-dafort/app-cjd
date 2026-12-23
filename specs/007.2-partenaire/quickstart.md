# Quickstart — SPEC 007.2

Pile de développement (README de `web/`), puis `npx playwright test board partner --project=mobile --project=desktop`.

| Scénario | Test |
|---|---|
| US1.1, US1.2, US1.4 | `e2e/partner.spec.ts` ; `partner-page.spec.ts` |
| US1.3 | `PartnerFundingTests` ; `partner-page.spec.ts` ; `e2e/partner.spec.ts` |
| US1.5 | `partner-page.spec.ts`, `PartnerTests`, `e2e/partner.spec.ts` |
| US2.1 | `board-page.spec.ts` ; `e2e/board.spec.ts` |
| FR-001 | `partner-page.spec.ts`, `TeamAuthorizationTests`, `e2e/partner.spec.ts` |
| FR-005 | `PartnerFundingTests`, `grant-form.spec.ts` |
