<!-- À coller en tête de chaque /speckit.plan, avant le plan-input.md de la spec -->

## 2. Contexte technique (format Spec Kit)

> Bloc à coller dans chaque `/speckit.plan`. Les versions sont celles stables en octobre 2026, à figer dans le dépôt au démarrage.

```markdown
## Technical Context

**Language/Version**: Java 25 (LTS) pour l'API ; TypeScript 6 pour le front (Node.js ≥ 24.15)
**Primary Dependencies**:
  - API : Spring Boot 4.1 (Spring Framework 7) — Web MVC, Security, Session JDBC,
    Data JPA, Validation, Mail, Actuator ; Spring Modulith ; Flyway ; springdoc-openapi ;
    Bucket4j ; Thumbnailator + TwelveMonkeys ImageIO
  - Front : Angular 22 (standalone, signals, zoneless), @angular/ssr, Angular CDK,
    Tailwind CSS 4, Transloco, @angular/service-worker (backoffice)
**Storage**: PostgreSQL 18 ; médias sur volume de fichiers derrière une interface
  `StockageMedias` (implémentation S3 prévue pour Kubernetes)
**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL),
  Spring Modulith verify ; Vitest (Angular) ; Playwright (E2E) ; axe-core ; Lighthouse CI
**Target Platform**: Linux VPS ; V1 Docker Compose ; V2 Kubernetes (kubeadm) + ArgoCD
**Project Type**: web — monorepo `api/` (Maven) + `web/` (espace Angular : `site`, `admin`, `ui`)
**Performance Goals**: LCP < 2,5 s en 4G lente ; accueil < 1 Mo ; API p95 < 200 ms
**Constraints**: FR/AR + RTL ; WCAG 2.2 AA ; aucun cookie ni traceur sur le site public ;
  fonctionne sans JavaScript côté site public ; un seul VPS
**Scale/Scope**: ~5 000 visites/mois, < 10 comptes backoffice, ~18 écrans backoffice (3 rôles : administrateur, éditeur, trésorier),
  1 page publique bilingue + pages d'actualités
```
