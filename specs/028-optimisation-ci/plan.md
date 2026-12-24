# Implementation Plan: CI plus rapide

**Branch**: `028-optimisation-ci` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Graphe des jobs

```text
build-api ──┬─> e2e ×6
build-web ──┴─> lighthouse ×2   (build-web n'est attendu que par Lighthouse)
api-test ×4 · web-test · infra
```

## Décisions

- `api/scripts/test-shard.sh` + `surefire.includesFile` : pas de modification de `pom.xml`. Pas de parallélisme dans
  une JVM (les tests vident des tables partagées).
- E2E : `shard` Playwright, une base par job, `workers: 1` conservé. Cache du site à 1 s pendant les E2E.
- E2E sur `ng serve` : essayés sur le code construit, ils perdaient la page d'essai des médias (mode développement
  seulement) et le type MIME du module PDF.
- `paths-ignore` limité à `docs/**` et `specs/**/*.md` : des tests lisent les contrats YAML de `specs/`.
- Aucune nouvelle dépendance.

## Coût

Estimation : environ 45 minutes facturées par exécution complète, contre 29 le 2026-12-05.
