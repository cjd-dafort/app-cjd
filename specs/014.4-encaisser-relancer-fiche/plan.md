# Implementation Plan: Fiche d'un membre — encaisser et relancer

**Branch**: `014.4-encaisser-relancer-fiche` · **Date**: 2026-12-30 · **Spec**: [spec.md](spec.md)

## Summary

Front seul (`web/projects/admin`) : aucune route d'API, aucune migration, aucune dépendance. Les opérations
d'encaissement, d'annulation et de relance existantes (SPEC 022, 014.3) sont appelées depuis les panneaux.

## Constitution Check

Mobile et ordinateur vérifiés ensemble (parcours `dues-sheet`) ; rien d'inventé ; droits inchangés côté serveur
(« Annuler » masqué hors Administrateur, l'API reste l'autorité). Pas d'écart.

## Conception

- `pages/dues/pay-step.ts`, `remind-step.ts` : les deux étapes, partagées par le panneau du registre et celui des
  cotisations. `step-queue.ts` : sélection traitée à la suite.
- « Annuler » (8 s) : `UndoToast` (SPEC 011.3) ; encaissement → `POST /dues/payments/{id}/cancel` ; fiche →
  réenregistrement des valeurs précédentes avec la nouvelle version (verrou optimiste).
- Saisie protégée : `unsavedChangesGuard` sur `members/new` et `members/:id`.

## Structure

`web/projects/admin/src/app/pages/{dues,members}/`, `app.routes.ts`, `web/e2e/`.
