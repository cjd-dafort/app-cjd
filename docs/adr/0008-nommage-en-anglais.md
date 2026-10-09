# ADR-0008 — Identifiants en anglais, composants réutilisables, maquette distante

- Statut : accepté
- Date : 2026-10-09

## Contexte

Jusqu'ici le code nommait les concepts métier en français (`Action`, `publier()`, `/api/admin/actualites`).
Le projet grossit (finances, plusieurs développeurs possibles), les bibliothèques et l'outillage sont anglophones,
et le mélange de langues dans un même identifiant (`getActualitePubliee`) est source d'erreurs.

## Décision

1. **Tous les identifiants sont en anglais**, contrats compris : classes, méthodes, variables, fichiers, paquets,
   sélecteurs, routes du backoffice, chemins REST, tables et colonnes SQL, champs JSON, énumérations, clés Transloco,
   noms de tests. Traduction unique dans `docs/glossary.md`.
2. Restent en français : commentaires, messages utilisateur, libellés du backoffice, documentation, specs, commits,
   URL publiques du site (`/fr/…`).
3. **Tout motif d'interface répété devient un composant de `projects/ui`** (préfixe `ui-`), testé avec axe.
4. **L'artifact de maquettes distant fait foi** ; `docs/design/` n'est qu'une copie de secours.

## Conséquences

- Renommage de l'existant (specs 001 à 004) en un lot : paquets Java, chemins REST, nouvelle migration Flyway
  (renommage de tables/colonnes/valeurs, sans toucher aux migrations commitées), contrats OpenAPI, code `web/`.
- Les `spec.md` historiques restent en français, avec une mention « Identifiants renommés selon ADR-0008 ».
- Les liens magiques déjà envoyés par e-mail cessent de fonctionner au déploiement (durée de vie courte : aucun impact).
- La constitution passe en 1.1.0 (règles vérifiables ajoutées).
