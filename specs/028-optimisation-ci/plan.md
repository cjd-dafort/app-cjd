# Implementation Plan: CI plus rapide

**Branch**: `028-optimisation-ci` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Graphe des jobs

```text
changes ─> build-api ──┬─> e2e ×12
           build-web ──┴─> lighthouse ×2   (build-web n'est attendu que par Lighthouse)
           api-test ×4 · web-test
tous ─> ci-ok   (seul contrôle obligatoire)
```

## Décisions

- `api/scripts/test-shard.sh` + `surefire.includesFile` : pas de modification de `pom.xml`. Pas de parallélisme dans
  une JVM (les tests vident des tables partagées).
- E2E : douze lots équilibrés, une base par job, `workers: 1` conservé (les parcours partagent réglages et nettoyage). Répartition
  par `web/e2e/shard.mjs` selon les durées mesurées : `--shard` de Playwright compte les tests, pas leur durée.
  Douze lots donnent au plus 19 jobs simultanés, pour une limite de 20 sur l'offre gratuite.
- E2E : `node_modules` et Chromium en cache ; plus d'installation apt (jusqu'à 3 minutes sur un lot).
- E2E : le balayage des largeurs du backoffice est un test par largeur, pour être réparti.
- E2E : cache du site à 1 s pendant les E2E.
- E2E sur `ng serve` : essayés sur le code construit, ils perdaient la page d'essai des médias (mode développement
  seulement) et le type MIME du module PDF.
- `paths-ignore` limité à `docs/**` et `specs/**/*.md` : des tests lisent les contrats YAML de `specs/`.
- `paths-ignore` gardé sur `push` seulement : sur une PR, un contrôle obligatoire qui ne démarre pas bloque la fusion. Le
  job `changes` applique le même filtre.
- `ci-ok` : un seul contrôle à déclarer dans GitHub, quel que soit le nombre de lots.
- `.claude/hooks/garde-e2e.mjs` : refuse à l'assistant les lancements E2E non ciblés (FR-007).
- Aucune nouvelle dépendance.

## Coût

Estimation : environ 45 minutes facturées par exécution complète, contre 29 le 2026-12-05.
