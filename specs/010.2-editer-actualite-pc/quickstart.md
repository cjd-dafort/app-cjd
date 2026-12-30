# Validation — SPEC 010.2

```bash
cd api && ./mvnw verify
cd web && npm ci && npm run build && npm test
cd web && npx playwright test e2e/news.spec.ts e2e/widths.spec.ts   # pile de dev requise
```
