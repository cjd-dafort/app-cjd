# Implementation Plan: Page d'accueil — accroche

**Branch**: `004-page-accueil` | **Date**: 2026-10-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-page-accueil/spec.md`

## Summary

Un administrateur modifie l'accroche (titre, mot en or, introduction, deux libellés de boutons, en FR et AR, plus une
photo 3:2) selon le cycle **Enregistrer / Aperçu / Publier**. L'accroche est un **singleton** du module `contenus` :
colonnes de la **version publiée** + colonne `brouillon jsonb` pour la **version de travail** (spec technique §3.4, §7.3).
« Enregistrer » écrit le brouillon sans toucher au site ; « Publier » copie le brouillon dans les colonnes publiées dans
une transaction, vide le cache public et journalise. L'**aperçu** ouvre la vraie page d'accueil du site SSR avec un
**jeton signé de 10 minutes** (`?apercu=<jeton>`) : l'API publique renvoie alors le brouillon, sans cache, et le site
affiche le bandeau « Aperçu — non publié ». Le mot en valeur est validé côté API (présent tel quel dans le titre, après
normalisation Unicode NFC) et le site découpe le titre autour de sa première occurrence. Un champ vide dans la langue
affichée donne un **repère `[À CONFIRMER]`** (jamais le texte de l'autre langue). La concurrence est gérée par un numéro
de version (409 + `modifiePar` / `modifieLe`). Le module implémente aussi le `FournisseurUsageMedias` exigé par la
SPEC 003 (sans lui, le nettoyage supprimerait la photo au bout de 30 jours). Décisions et alternatives :
[research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (LTS) pour l'API ; TypeScript 6 pour le front (Node.js ≥ 24.15)

**Primary Dependencies**:
  - API : Spring Boot 4.1 — Web MVC, Security, Data JPA, Validation, Modulith, Flyway, cache Caffeine (déjà au
    `pom.xml`). Signature du jeton d'aperçu : `javax.crypto.Mac` (HmacSHA256) du JDK. **Aucune dépendance ajoutée.**
  - Front : Angular 22 (standalone, signals, zoneless), Reactive Forms typés, Tailwind CSS 4, Transloco, composants
    `cjd-media-picker` et `cjd-image` de la SPEC 003. **Aucune dépendance ajoutée.**

**Storage**: PostgreSQL 18 — table `accroche` (une seule ligne) ; la photo est un `media` (SPEC 003)

**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL), Spring Modulith verify ; Vitest
  (découpe du titre, composant d'accroche, écran d'administration) ; Playwright (parcours P1) ; axe-core (écran et
  bloc d'accroche, FR et AR)

**Target Platform**: Linux VPS ; V1 Docker Compose ; V2 Kubernetes (le secret d'aperçu doit alors être partagé entre
  les réplicas : variable d'environnement, pas de valeur aléatoire par démarrage en production)

**Project Type**: web — monorepo `api/` (Maven) + `web/` (`admin`, `site`, `ui`)

**Performance Goals**: écran d'administration utilisable en 4G ; `GET /api/public/accroche` < 50 ms (cache mémoire) ;
  l'accroche pèse < 5 Ko hors photo ; photo d'accroche servie en `priority` (LCP < 2,5 s, accueil < 1 Mo)

**Constraints**: publication visible en < 60 s (30 s de cache API + 30 s côté site, comme la SPEC 002) ; aperçu jamais
  mis en cache ni indexé ; textes affichés comme texte brut ; WCAG 2.2 AA ; mobile d'abord (390 px) ; propriétés CSS
  logiques ; aucun texte d'interface en dur dans `site`

**Scale/Scope**: 1 ligne en base, < 10 comptes, 1 écran d'administration (`page-accueil`), 1 bloc de site
  (`cjd-accroche`), 4 routes d'administration + 1 route publique

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Paires `*_fr` / `*_ar` pour chaque texte ; la langue affichée n'emprunte jamais l'autre (FR-012). Textes du bloc (repère, bandeau d'aperçu) dans `fr.json` **et** `ar.json`. L'arabe du bandeau et du repère est une traduction à faire relire par le bureau (voir R-11). |
| II. Mobile et desktop à égalité | ⚠️ | Écran conçu à 390 px (maquette `BO-Mobile-Page`) : onglets FR / AR, barre fixe Aperçu / Publier, zones ≥ 44 px ; deux colonnes au-delà de 1024 px (`BO-PC-Page`). Écart v1.2 : parité desktop (1440 px, défilement 360-1920 px) à traiter par les specs 017 et 019. |
| III. Sobre en données | ✅ | Aucune dépendance ; réponse JSON minimale ; photo d'accroche via `cjd-image` (WebP/JPEG, `srcset`, `priority`) ; rendu complet côté serveur, lisible sans JavaScript. |
| IV. Accessible (WCAG 2.2 AA) | ✅ | Compteurs liés aux champs (`aria-describedby`), erreurs annoncées (`role="alert"`), onglets au clavier, bandeau d'aperçu en `role="status"`. Mot en or sur fond bleu nuit : contraste or `#F5B400` / nuit `#0A2A5E` ≈ 7,6:1 (≥ 4,5:1), à confirmer par un test axe sur le rendu réel. |
| V. Rien d'inventé | ✅ | Aucun contenu par défaut : tant que rien n'est publié, tous les champs affichent le repère. Aucune valeur de départ dans la migration. Le backoffice signale chaque repère restant : message « le site affiche encore des repères » tant que l'accroche n'a jamais été publiée (US4-7), pastille et avertissement pour l'arabe incomplet (US4-5), blocage de la publication pour le français et la photo (FR-017). |
| VI. Le bureau garde la main | ✅ avec écart | Seul « Publier » modifie le site pour les textes et le **choix** de la photo ; chaque enregistrement et chaque publication est tracé (`ActiviteEffectuee`). Le lien d'aperçu est délivré à un administrateur connecté (jeton signé et court). **Écart** : la description et le recadrage de la photo appartiennent au média (SPEC 003) et s'appliquent à la photo déjà en ligne sans publication (R-15). L'écran en avertit (FR-018) et le journal des médias les trace. |
| VII. Sécurité par défaut | ✅ | Route admin réservée au rôle ADMIN **au niveau URL** (403 avant lecture du corps), CSRF actif, jeton d'aperçu HMAC signé à durée courte, secret hors dépôt, textes jamais interprétés comme balisage (R-07). |
| VIII. Simple à exploiter | ✅ | Aucun service ni dépendance ; une variable d'environnement (`CJD_APERCU_SECRET`) à ajouter à la configuration, jamais commitée. |
| IX. Testé avant d'être livré | ✅ | Chaque scénario d'acceptation → un test (table dans `quickstart.md`) ; un E2E Playwright pour le parcours P1. |
| X. Fidèle aux maquettes | ✅ | Écran fidèle à `BO-Mobile-Page` / `BO-PC-Page` (relus) : onglets Français / العربية, « Photo principale — Commune aux deux langues », « Mot mis en valeur (en or) », compteur `168 / 220`, pastille de statut, barre Aperçu / Publier. Rendu du bloc sur `Mobile-AR` / `Desktop`. |
| Règle : textes visibles hors `fr.json`/`ar.json` | ✅ | Clés `accroche.repere`, `accroche.apercu` dans les deux dictionnaires. Libellés des boutons : viennent de l'API. |
| Règle : CSS physique interdite | ✅ | Utilitaires logiques (`ms-*`, `pe-*`, `text-start`, `inset-inline-*`). |
| Règle : `/api/admin/**` 401 sans session, 403 pour un éditeur | ✅ | Tests 401 et 403 sur les 4 routes d'administration, y compris avec un corps invalide (le 403 prime). |
| Règle : migrations rejouées sur base vide | ✅ | `V004__accroche.sql` rejouée par Testcontainers. |
| Règle : dépendance front sans justification | ✅ | Aucune. |

**Post-conception** : mêmes verdicts. Écart à signaler (pas une violation) : le diagramme de dépendances du module
`contenus` (spec technique §7.1) ne montre pas `auth` ; l'accroche en a besoin pour afficher « modifié par » (API
`NomsUtilisateurs`) et identifier l'acteur. Dépendance vers `auth.api` seulement, à ajouter au diagramme (R-10).

## Project Structure

### Documentation (this feature)

```text
specs/004-page-accueil/
├── plan.md              # Ce fichier
├── research.md          # Décisions et alternatives (R-01 à R-12)
├── data-model.md        # Table accroche, JSON du brouillon, états, règles de validation
├── quickstart.md        # Validation de bout en bout + correspondance scénarios → tests
├── contracts/
│   └── accroche-api.yaml  # OpenAPI 3.1 : /api/public/accroche, /api/admin/accroche[/publier|/apercu]
├── checklists/requirements.md
└── tasks.md             # Produit par /speckit-tasks (pas par cette commande)
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── commun/
│   ├── TexteBilingue.java        # @Embeddable (fr, ar) — réutilisé par les SPEC 005 à 010
│   ├── StatutPublication.java    # BROUILLON, PUBLIE, PUBLIE_MODIFIE (PROGRAMME ajouté par la SPEC 010)
│   └── ContenuPubliable.java     # @MappedSuperclass : statut, @Version, modifie*/publie* (le brouillon typé
│                                 #   reste dans la sous-classe, voir R-02)
├── contenus/
│   ├── api/                      # AccrocheApi (lecture publique par langue, aperçu) + record AffichageAccroche
│   │                             #   @NamedInterface("api")
│   ├── web/                      # AccrocheAdminController, AccrochePubliqueController, DTO record
│   │                             #   (AccrocheAdmin, SaisieAccroche, ResultatPublication, LienApercu)
│   ├── domaine/                  # Accroche (entité), ContenuAccroche (record du brouillon), ChampsAccroche
│   │                             #   (limites), ValidationAccroche, AccrocheService, AccrocheMediaUsage
│   │                             #   (FournisseurUsageMedias), NormaliseurSaisie
│   └── infra/                    # AccrocheRepository, CacheAccroche (Caffeine, vidé après validation),
│                                 #   JetonApercu (HMAC), AutorisationsAccrocheSecurite
api/src/main/resources/
├── application.yml               # + cache `accroche-public` ; cjd.apercu.duree (10m), cjd.apercu.secret
└── db/migration/V004__accroche.sql
api/src/test/java/mr/cjd/site/contenus/   # un test d'intégration Testcontainers par scénario + tests unitaires
                                          #   (validation, jeton d'aperçu, usage des médias)

web/projects/admin/src/app/pages/page-accueil/   # écran « Page d'accueil » : formulaire FR/AR, photo, état, barre d'actions
web/projects/admin/src/app/app.routes.ts         # + route `page-accueil` (roleGuard('ADMIN'))
web/projects/site/src/app/
├── accroche/                    # AccrocheService (lecture, transfert SSR), decouper-titre.ts (fonction pure)
├── composants/accroche/         # cjd-accroche : titre découpé, intro, 2 boutons, photo (`cjd-image`, priorité)
└── pages/accueil/accueil.ts     # + cjd-accroche en tête, lecture de `?apercu`, bandeau d'aperçu
web/projects/site/src/i18n/fr.json, ar.json      # + accroche.repere, accroche.apercu
web/projects/site/src/server.ts                  # + `Cache-Control: private, no-store` et `X-Robots-Tag: noindex` si `?apercu`
web/e2e/accroche.spec.ts                         # parcours P1
infra/                                           # + variable CJD_APERCU_SECRET (exemple vide, jamais de valeur)
```

**Structure Decision**: web application, structure existante du monorepo ; code métier dans le module Modulith
`contenus` (ADR-0001) qui ne dépend que de `commun`, `medias.api` et `auth.api`. L'écran d'administration est nommé
`page-accueil` (la spec technique §16 le désigne `admin/page` : même écran, nom plus explicite).

## Périmètre : ce que cette spec livre et ce qui revient aux autres

| Élément | Livré par la SPEC 004 | Repris par |
|---|---|---|
| Accroche (données, API, écran, bloc de site, aperçu) | Intégralement | — |
| `TexteBilingue`, `StatutPublication`, `ContenuPubliable` | Créés ici (premier contenu publiable) | SPEC 005, 006, 010 les réutilisent ; `ContenuPubliable` sera généralisée si leur brouillon l'exige |
| `FournisseurUsageMedias` pour la photo | Implémenté et testé ici (brouillon **et** version publiée comptent comme usage) | — |
| Vérification de l'emplacement de la photo | Ajout d'une méthode `MediasApi.emplacementDe(UUID)` (seul changement au module `medias`, tâche T054) : sans elle, `contenus` ne peut pas refuser une photo prévue pour une autre place | — |
| Règle « description FR présente » (SPEC 003, FR-009) | Appelée dans « Publier » (`MediasApi.sansDescriptionFr`) ; la description AR est vérifiée via `MediasApi.image(…, AR).altAbsente()` | — |
| Cibles des deux boutons | Fixes : ancres `#don` (« Nous soutenir ») et `#contact` du site | SPEC 008 : poser ces `id` sur les sections correspondantes |
| Assemblage de la page d'accueil, balises Open Graph (titre, photo de l'accroche) | Le bloc `cjd-accroche` et ses données | SPEC 008 : page complète, SEO, `?apercu` pour les autres blocs (le jeton est prévu pour être réutilisé) |
| Scénarios de bout en bout du site AR | Vérifiés en test de composant et d'API | SPEC 008 les complète |

## Dépendances à valider

Aucune dépendance nouvelle, côté API comme côté front. Une **variable d'environnement** est ajoutée :
`CJD_APERCU_SECRET` (clé de signature du jeton d'aperçu, ≥ 32 octets aléatoires). En développement, une clé aléatoire
est générée à chaque démarrage (les aperçus ouverts avant un redémarrage cessent de fonctionner) ; en production,
l'API **refuse de démarrer** si la variable est vide (profil `prod`). Le secret n'entre jamais dans le dépôt ni dans les
journaux.

## Complexity Tracking

Aucune violation de la constitution à justifier. Un point de vigilance, non une dérogation : `ContenuPubliable` est
créée avec un seul contenu connu ; elle reste volontairement minimale (R-02) pour ne pas figer une abstraction avant
que les SPEC 005, 006 et 010 n'en aient besoin.
