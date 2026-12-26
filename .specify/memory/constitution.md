# Constitution du Club des Jeunes de Dafort (C.J.D.)

## Principes fondamentaux

Ces principes s'imposent à toutes les specs, plans et tâches. Un écart doit être justifié dans le
`plan.md` concerné et validé par le bureau.

### I. Bilingue à égalité
Chaque texte visible du site existe en FR et en AR. L'AR s'affiche de droite à gauche
(`dir="rtl"`, mise en page miroir) avec une police adaptée (Readex Pro). Aucune chaîne n'est codée
en dur dans l'interface publique : tout vient des contenus ou des fichiers de traduction.

### II. Mobile et desktop à égalité
Chaque écran du site public et du backoffice a une maquette mobile (390 px) et une maquette desktop
(1440 px), livrées, testées et acceptées ensemble ; la mise en page bascule à 1024 px. Toute fonction
MUST être réalisable au téléphone comme sur ordinateur. Zones tactiles d'au moins 44 × 44 px sur
mobile ; clavier, souris et glisser-déposer pris en charge sur desktop. Aucun défilement horizontal
entre 360 et 1920 px de large. Sur ordinateur, une page du backoffice MUST tenir dans l'écran sans
défilement, de 1180 × 760 à 1920 × 1080 : les listes se parcourent par pagination (SPEC 011.2). Au
téléphone, le défilement vertical est normal.

### III. Sobre en données
Les visiteurs sont souvent sur réseau mobile lent. La page d'accueil pèse moins de 1 Mo au premier
chargement, images comprises, et s'affiche sans JavaScript (rendu serveur).

### IV. Accessible
Niveau WCAG 2.2 AA : contrastes, libellés de champs, navigation au clavier, focus visible.
`prefers-reduced-motion` est respecté pour toutes les animations.

### V. Rien d'inventé
Une donnée manquante s'affiche comme repère provisoire visible (`[À CONFIRMER]`), jamais comme une
valeur plausible. Le backoffice signale chaque repère restant.

### VI. Le bureau garde la main
Un contenu publié ne change sur le site que lorsqu'un membre clique sur « Publier ». Toute
modification est tracée (qui, quoi, quand).

### VII. Sécurité par défaut
Pas d'inscription publique au backoffice : les comptes sont créés par invitation. Les mots de passe
sont hachés (Argon2id ou bcrypt). Les sessions utilisent un cookie `HttpOnly; Secure; SameSite=Lax`,
avec protection CSRF et limitation de débit sur la connexion et le formulaire public. Les données
personnelles des messages sont minimisées.

### VIII. Simple à exploiter
Un seul VPS ; `docker compose up -d` suffit à tout démarrer. Sauvegarde quotidienne automatique de
la base et des médias.

### IX. Testé avant d'être livré
Chaque scénario d'acceptation devient un test automatisé. Back : JUnit + Testcontainers. Front :
tests de composants + un test E2E Playwright par parcours P1, exécuté en format mobile et en format desktop.

### X. Fidèle aux maquettes
Palette (bleu nuit `#0A2A5E`, bleu `#1654A6`, or `#F5B400`, fond `#F4F2EC`), typographies (Bricolage
Grotesque pour les titres, Readex Pro pour le texte), composants et libellés suivent l'artifact de
maquettes, dans ses versions mobile et desktop.

## Règles vérifiables

Contrôle de constitution (spec technique §13), vérifié par `/speckit-analyze` et à la revue :

- Aucun texte visible du site codé en dur hors `fr.json` / `ar.json`.
- Aucune propriété CSS physique (`left`, `right`, `margin-left`…) dans `site` et `ui`.
- Chaque route `/api/admin/**` a un test « 401 sans session » et, si elle est réservée, un test
  « 403 pour un éditeur ».
- Chaque écran livré a ses deux maquettes (mobile et desktop), un parcours E2E dans les deux formats et
  aucun défilement horizontal de 360 à 1920 px.
- Aucune page du backoffice ne défile sur ordinateur entre 1180 × 760 et 1920 × 1080 (NFR-08).
- Lighthouse en profils « mobile 4G lente » et « desktop » : LCP < 2,5 s, accessibilité ≥ 95.
- Chaque migration Flyway est rejouée sur base vide en CI.
- Aucune dépendance front ajoutée sans justification dans le `plan.md` (poids du site).
- Tous les identifiants du code sont en anglais, selon `docs/glossary.md` (ADR-0008).
- Tout motif d'interface répété est un composant de `web/projects/ui`, avec un test d'accessibilité (axe).
- Les écrans sont comparés à l'artifact de maquettes distant, pas à une copie locale.

## Flux de développement

- Spec-driven : rien n'est codé qui ne figure pas dans une spec (`specs/NNN-*/`). Déroulé :
  `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` →
  `/speckit-analyze` → `/speckit-implement`.
- Une tâche est finie quand `./mvnw verify` et/ou `npm run build && npm test` passent.
- Avant fusion, les sous-agents `revue-spec`, `revue-securite` et `revue-a11y-rtl` relisent le diff.
- Aucun secret (mot de passe, clé, `.env`) dans le dépôt ni dans les journaux.
- Une migration Flyway déjà commitée n'est jamais modifiée : toute évolution passe par une nouvelle
  migration.
- Commits : Conventional Commits en français, avec la spec en portée (`feat(006): …`).

## Gouvernance

Cette constitution prévaut sur les autres pratiques du projet. En cas de conflit sur le choix
technique, la spec technique (`docs/reference/specification-technique-cjd.md`) et les ADR de
`docs/adr/` font foi ; pour le comportement attendu, ce sont les specs.

- **Amendement** : toute modification passe par `/speckit-constitution`, est commitée séparément
  (`docs: amend constitution to vX.Y.Z`) et validée par le bureau.
- **Versionnage** (sémantique) : MAJOR pour la suppression ou la redéfinition incompatible d'un
  principe ; MINOR pour un principe ou une section ajouté ou nettement élargi ; PATCH pour une
  clarification sans effet sur le fond.
- **Conformité** : chaque `plan.md` contient un contrôle de constitution ; `/speckit-analyze` signale
  tout écart ; chaque revue de pull request vérifie les règles vérifiables ci-dessus. Toute
  complexité ou dérogation doit être justifiée par écrit.
- **Guide d'exécution** : `CLAUDE.md` (racine) et les fichiers de règles de `.claude/rules/`.

**Version**: 1.3.0 | **Ratified**: 2026-10-08 | **Last Amended**: 2026-12-26
