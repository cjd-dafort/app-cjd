# ADR-0001 — Monorepo et monolithe modulaire

**Statut** : Proposé

**Contexte.** Un développeur, deux applications Angular, une API, une infrastructure. Spec Kit travaille mieux quand specs, plan et code sont dans le même dépôt.

**Options.**

| | Monorepo `api/` + `web/` + `infra/` | Dépôts séparés (api, web, infra) |
|---|---|---|
| Une fonctionnalité touche API + front | Une branche, une PR, une spec | Trois PR à synchroniser |
| Spec Kit | `specs/` unique, `/speckit.implement` voit tout | Specs dupliquées ou éclatées |
| CI | Filtres par chemin (`paths:`) | Plus simple par dépôt |
| GitOps V2 | Manifests dans `infra/` ou dépôt GitOps séparé | Naturel |

Pour l'architecture de l'API :

| | Couches classiques (controller/service/repository) | Hexagonal strict (ports/adaptateurs) | Monolithe modulaire (Spring Modulith) |
|---|---|---|---|
| Effort | Faible | Élevé | Faible à moyen |
| Frontières entre fonctionnalités | Aucune, tout se mélange vite | Fortes | Fortes, vérifiées par un test |
| Adapté à du CRUD éditorial | Oui | Surdimensionné | Oui |

**Décision.** Monorepo. API en **monolithe modulaire** : un module Spring Modulith par domaine fonctionnel, avec des couches simples à l'intérieur. Les modules communiquent par appels d'API publiques de module ou par événements (`ContenuPublie`, `MessageRecu`). Le dépôt GitOps de la V2 reste séparé (voir ADR-0006).

**Conséquences.**
- Un test `ApplicationModules.of(CjdApplication.class).verify()` casse la construction si un module utilise les classes internes d'un autre.
- La documentation des modules (diagrammes C4) est générée par Spring Modulith dans `api/target/spring-modulith-docs`.
- Si un jour un module doit devenir un service séparé, ses frontières sont déjà propres.

_Source : docs/reference/specification-technique-cjd.md §5._
