# Research: Consignes Claude unifiées

## R1 — Règles par thème chargées selon les chemins
- **Decision**: `.claude/rules/*.md` avec en-tête YAML `paths:` (motifs glob) ; sans `paths`, le fichier est toujours chargé.
- **Rationale**: mécanisme natif de Claude Code ; satisfait FR-007 sans script.
- **Alternatives**: `CLAUDE.md` par dossier (situation actuelle, doublons) ; `@import` dans le CLAUDE.md racine (tout chargé, pas de portée).

## R2 — Forme des garde-fous
- **Decision**: étendre `garde-fichiers.mjs` (PreToolUse `Edit|Write|MultiEdit`) en dispatcher vers des modules `regles/*.mjs` ; code 2 + stderr = refus ; avertissement = sortie 0 avec JSON `hookSpecificOutput.additionalContext`.
- **Rationale**: FR-013 (pas de mécanisme parallèle) ; aucun nouveau processus par règle → < 0,5 s.
- **Alternatives**: un hook par règle (N démarrages Node) ; lint en PostToolUse (l'écriture a déjà eu lieu).

## R3 — Texte contrôlé
- **Decision**: `Write` → `content` ; `Edit` → `new_string` ; `MultiEdit` → chaque `edits[].new_string`. Seul le texte nouveau est analysé (FR-018). Exception i18n : contenu final reconstitué (fichier actuel + remplacements) puis comparé à l'autre dictionnaire.
- **Rationale**: ne bloque pas une modification sur un fichier ancien non conforme.

## R4 — Détection RTL sans faux positifs
- **Decision**: dans `.html`/`.ts` du front, n'analyser que les valeurs d'attributs `class`/`[class]`/`ngClass` et les chaînes de gabarits ; motif `(^|[\s"'`:])-?(ml|mr|pl|pr|left|right)-(\d|px|auto|\[)` et `text-(left|right)\b`, préfixes de variantes (`lg:`, `hover:`) admis. Dans `.css/.scss` : propriétés `margin-left|margin-right|padding-left|padding-right|left|right|text-align:\s*(left|right)|border-left|border-right` en début de déclaration.
- **Rationale**: Edge case « left/right dans un texte, une clé, une URL » ; `float: left` toléré.
- **Alternatives**: grep brut (faux positifs sur `left` dans les textes).

## R5 — Couleur en dur
- **Decision**: motif `#[0-9a-fA-F]{3,8}\b` dans `.css/.scss/.html/.ts` de `web/projects/**` ; aussi `rgb(`/`hsl(` littéraux. Exemptés : `ui/src/styles/tokens.css`, blocs `@theme` des `styles.css`, `*.svg`, `web/maintenance/**`, `*.spec.ts`, `web/e2e/**`.
- **Rationale**: aucun hex hors jetons aujourd'hui (vérifié) ; `#` des ancres (`href="#main"`) exclu par le contrôle hexadécimal strict + bornage.

## R6 — Cohérence FR/AR
- **Decision**: à l'écriture de `site/src/i18n/{fr,ar}.json`, aplatir les clés des deux dictionnaires (contenu final de l'un, disque pour l'autre). Clés dans le fichier écrit absentes de l'autre : écriture de `fr.json` → avertissement ; écriture de `ar.json` → refus si `ar` a des clés absentes de `fr` ou si `fr` a des clés absentes de `ar` (le second fichier doit égaliser). JSON invalide → laisser passer (FR-015).
- **Rationale**: Edge case « deux écritures successives ».

## R7 — SSR
- **Decision**: `window.`, `document.`, `localStorage` dans `web/projects/site/**/*.ts` hors `*.spec.ts` → avertissement si le fichier ne contient ni `isPlatformBrowser` ni `afterNextRender`.

## R8 — Tests et CI
- **Decision**: `node --test .claude/hooks/tests/` : chaque test appelle le hook en sous-processus avec un JSON d'entrée (protocole réel). Ajout d'une étape au job front de `ci.yml` (la CI est de l'outillage, pas du code applicatif).
- **Rationale**: FR-014 ; sans dépendance.

## R9 — Écarts existants (FR-018)
- **Decision**: balayage du code existant avec les mêmes modules (script `--scan`) ; résultat consigné dans `traceability.md`. Constat préliminaire : 0 écart RTL, 0 hex hors jetons.
