# Contrat : fichiers de règles

| Fichier | `paths` | Contenu |
|---|---|---|
| `conventions.md` | — (toujours) | langue du code, glossaire, commits, nommage des tests, dépendances, rien d'inventé |
| `qualite-revues.md` | — (toujours) | mobile/desktop, un test par scénario, « fini » = verify/build/test, revues avant PR |
| `bilingue-rtl.md` | `web/**`, `api/**` | FR/AR à égalité, `*_fr`/`*_ar`, i18n (hook i18n-keys), RTL (hook rtl) |
| `maquette-design.md` | `web/**`, `docs/design/**` | artifact fait foi, jetons (hook hex-color), composants réutilisables, intégration |
| `api.md` | `api/**` | Modulith, conventions Spring, routes, sécurité, e-mail, médias, tests 401/403 |
| `base-de-donnees.md` | `api/src/main/resources/db/**`, `api/**/domain/**`, `api/**/infra/**` | Flyway (hook flyway-migration), compatibilité N-1, transaction unique, UUID v7 |
| `front.md` | `web/**` | projets, Angular, SSR (avertissement ssr-globals), formulaires, a11y, budget, commandes |
| `infra-securite.md` | `infra/**`, `.github/**`, `scripts/**`, `**/.env*` | secrets (hook secrets), exploitation 012, actions soumises à confirmation (FR-016) |

En-tête :

```markdown
---
paths:
  - "web/**"
---
```
