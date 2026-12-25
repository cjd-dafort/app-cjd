# Quickstart — SPEC 007.1

Pile de développement (README de `web/`), puis `npx playwright test board-member board --project=mobile --project=desktop`.

| Scénario | Test |
|---|---|
| US1.1, US1.2, US1.3 | `e2e/board-member.spec.ts` ; `BoardMemberTests` ; `member-page.spec.ts` ; `former-page.spec.ts` |
| US1.4, FR-005 | `member-page.spec.ts`, `TeamAuthorizationTests`, `e2e/board-member.spec.ts` |
| US1.5 | `member-page.spec.ts`, `BoardMemberTests` |
| FR-001, FR-006, FR-007 | `BoardMemberRegistryLinkTests`, `registry-link.spec.ts`, `e2e/board-member.spec.ts` |
| FR-002 | `member-page.spec.ts` |
