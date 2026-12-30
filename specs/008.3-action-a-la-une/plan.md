# Plan — SPEC 008.3

Déjà livré par les SPEC 006 et 008 : tri « à la une d'abord » et recadrage 16:9 côté API
(`ActionService.display`, `featuredImage`), pastille « À la une », carte sur deux colonnes.

Reste, dans la carte partagée `web/projects/ui/src/lib/action-card/action-card.ts` (site et aperçu) : colonnes 8/7,
photo 16:9 qui remplit sa colonne, tailles et marges du texte et de la pastille. Aucun changement d'API, de base de
données ni de dépendance. L'arabe est obtenu par le sens d'écriture de la grille.

Tests : `action-card.spec.ts` (structure) et `e2e/action-editor.spec.ts`, US3 (géométrie, mobile et desktop, FR et AR).
