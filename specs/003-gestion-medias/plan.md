# Implementation Plan: Gestion des médias (photos et logos)

**Branch**: `003-gestion-medias` | **Date**: 2026-10-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-gestion-medias/spec.md`

## Summary

Un membre du bureau (Administrateur ou Éditeur) ajoute une photo ou un logo depuis son téléphone via un sélecteur
partagé `cjd-media-picker` : envoi avec progression, aperçu, recadrage au format de l'emplacement, descriptions FR / AR.
Approche : un envoi `POST /api/admin/medias` est contrôlé (octets magiques, poids, nombre de pixels), **redressé,
débarrassé de ses métadonnées et conservé en privé** comme original (Q2) ; les versions 480 / 960 / 1600 px en WebP et
JPEG sont fabriquées à partir de la zone recadrée, sans jamais agrandir ; chaque jeu de versions porte un numéro de
révision dans son nom de fichier (cache d'un an sans risque d'image périmée). Le SVG (logos seulement) est nettoyé par
une liste blanche d'éléments, sans nouvelle dépendance. Le HEIC est converti en JPEG **dans le navigateur** avant envoi
(aucune bibliothèque Java sûre pour le décoder, voir R-02). Le module `medias` ignore tout des contenus : il interroge
des « fournisseurs d'usage » que chaque module de contenu implémentera, ce qui sert aussi bien le refus de suppression
(FR-011) que le nettoyage automatique à 30 jours (FR-016, Q1). Il expose une `MediasApi` (image publique avec `srcset`
et description, contrôle « description FR présente ») aux specs 004 à 010. Côté site, un composant `cjd-image` (élément
`<picture>`) sert la version adaptée. Décisions et alternatives : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (LTS) pour l'API ; TypeScript 6 pour le front (Node.js ≥ 24.15)

**Primary Dependencies**:
  - API : Spring Boot 4.1 — Web MVC, Security, Data JPA, Validation, Modulith, Flyway, Bucket4j (déjà au `pom.xml`).
    *Ajoutées par cette spec* (déjà prévues par la spec technique §4.1 sauf la dernière, voir « Dépendances à valider ») :
    `net.coobird:thumbnailator`, `com.twelvemonkeys.imageio:imageio-jpeg` (+ `imageio-core`), et
    `com.twelvemonkeys.imageio:imageio-webp` (lecture du WebP reçu, Java pur) et `org.sejda.imageio:webp-imageio`
    (**écriture** du WebP, bibliothèque native libwebp embarquée ; son lecteur natif est désenregistré, voir research.md).
  - Front : Angular 22 (standalone, signals, zoneless), Reactive Forms typés, Tailwind CSS 4, Angular CDK (déjà
    prévu). **Aucune dépendance front ajoutée** : le recadrage est un composant maison (pas de bibliothèque de
    recadrage, règle des 20 ko).

**Storage**: PostgreSQL 18 (table `media`) ; fichiers sur le volume `media` via l'interface `StockageMedias` (ADR-0003)

**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL), Spring Modulith verify ; Vitest
  (Angular) ; Playwright (parcours P1 : ajout d'une photo) ; axe-core (picker et fenêtre de recadrage)

**Target Platform**: Linux VPS ; V1 Docker Compose ; V2 Kubernetes. L'image API doit rester basée sur **glibc**
  (`eclipse-temurin:25-jre`, Ubuntu) : la bibliothèque WebP native n'est pas fournie pour Alpine / musl.

**Project Type**: web — monorepo `api/` (Maven) + `web/` (`admin`, `site`, `ui`)

**Performance Goals**: traitement synchrone d'une photo de 12 Mpx en < 4 s sur le VPS (assertion large de 10 s en intégration continue, T024) ; photo de 5 Mo servie sur
  mobile en < 150 Ko (SC-001) ; lecture publique d'un média : fichier statique servi par Caddy (aucun appel API)

**Constraints**: 15 Mo par fichier ; 40 Mpx maximum décodés (mémoire : heap ≈ 576 Mo avec la limite actuelle de
  768 Mo) ; **un seul traitement d'image à la fois** (sémaphore) ; WCAG 2.2 AA ; mobile d'abord (390 px) ; propriétés
  CSS logiques ; aucun texte d'interface en dur dans `site` ; HEIC converti côté navigateur ; originaux jamais servis

**Scale/Scope**: quelques centaines de médias (< 5 Go à terme), < 10 comptes, 1 composant d'admin
  (`cjd-media-picker` + fenêtre de recadrage), 1 composant de site (`cjd-image`), 4 routes d'administration

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Descriptions `alt_fr` / `alt_ar` par média ; description arabe absente → repère visible sur la version AR, jamais inventée. Le backoffice reste en français seulement (§9.2). Textes de `cjd-image` (repère de description manquante) dans `fr.json` **et** `ar.json`. |
| II. Mobile et desktop à égalité | ⚠️ | Picker et recadrage conçus à 390 px : appui, glisser au doigt, curseur de zoom, zones ≥ 44 px ; HEIC des iPhone converti en JPEG avant envoi. Écart v1.2 : parité desktop (1440 px, défilement 360-1920 px) à traiter par les specs 017 et 019. |
| III. Sobre en données | ✅ | Versions 480 / 960 / 1600 px en WebP et JPEG, qualité réglée pour SC-001 ; jamais d'agrandissement ; `<picture>` + `srcset` ; aucune dépendance front. |
| IV. Accessible (WCAG 2.2 AA) | ✅ | Description alternative obligatoire (FR), progression annoncée (`role="progressbar"`), recadrage utilisable au clavier (flèches + curseur) et pas seulement au glisser (WCAG 2.5.7), test axe. |
| V. Rien d'inventé | ✅ | Aucune description générée automatiquement ; description arabe manquante signalée par un repère. |
| VI. Le bureau garde la main | ✅ avec écart | Un envoi n'est pas une publication : un média n'apparaît sur le site que lorsqu'un contenu qui l'utilise est publié. Chaque ajout, recadrage, modification de description et suppression est tracé (`ActiviteEffectuee`). **Écart** : la suppression automatique à 30 jours (FR-016) est une action sans clic ; elle ne touche que des médias sans aucun usage et est journalisée (acteur « système »). |
| VII. Sécurité par défaut | ✅ | Voir R-06 à R-09 : octets magiques, plafond de pixels, SVG par liste blanche + en-tête CSP `sandbox`, originaux privés (404 côté Caddy), limitation de débit des envois, routes sous session + CSRF. |
| VIII. Simple à exploiter | ⚠️ à valider | Aucun nouveau service, mais **une bibliothèque native (libwebp) embarquée dans l'API** et une limite mémoire probablement à relever (768 Mo → 1 Go). Voir « Dépendances à valider ». |
| IX. Testé avant d'être livré | ✅ | Chaque scénario d'acceptation → un test (table dans `quickstart.md`) ; SC-002 et SC-005 en tests automatisés avec fichiers générés par le code de test. |
| X. Fidèle aux maquettes | ⚠️ à vérifier | Écrans photo / recadrage à relire dans `docs/design/` avant l'implémentation (tâche dédiée). |
| Règle : textes visibles hors `fr.json`/`ar.json` | ✅ | Seul `cjd-image` (site) affiche un texte : clé `image.descriptionAbsente`. |
| Règle : CSS physique interdite | ✅ | Utilitaires logiques ; le cadre de recadrage utilise `inset-inline-*`, les coordonnées du recadrage sont en pixels de l'image, pas en « gauche / droite » CSS. |
| Règle : `/api/admin/**` 401 sans session, 403 pour un éditeur | ✅ | 401 testé sur les 4 routes. Les routes sont ouvertes à l'Éditeur (FR-012), **sauf** l'envoi à l'emplacement `LOGO_CLUB`, réservé à l'Administrateur : test 403 dédié, plus un test « un Éditeur peut » pour les autres emplacements. |
| Règle : migrations rejouées sur base vide | ✅ | `V003__medias.sql` rejouée par Testcontainers. |
| Règle : dépendance front sans justification | ✅ | Aucune. |

**Post-conception** : mêmes verdicts. Les deux ⚠️ restent ouverts jusqu'à la validation des dépendances (VIII) et la relecture des maquettes (X).

## Project Structure

### Documentation (this feature)

```text
specs/003-gestion-medias/
├── plan.md              # Ce fichier
├── research.md          # Décisions et alternatives (R-01 à R-12)
├── data-model.md        # Table media, emplacements, versions, règles de validation
├── quickstart.md        # Validation de bout en bout + correspondance scénarios → tests
├── contracts/
│   └── medias-api.yaml  # OpenAPI 3.1 : /api/admin/medias[/{id}]
├── checklists/requirements.md
└── tasks.md             # Produit par /speckit-tasks (pas par cette commande)
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── medias/
│   ├── api/                 # StockageMedias (existant) + MediasApi (image publique, contrôle description FR)
│   │                        #   + FournisseurUsageMedias (SPI implémentée par les modules de contenu) + records
│   │                        #   ImagePublique, UsageMedia ; @NamedInterface("api")
│   ├── web/                 # MediasAdminController, DTO record (MediaAdmin, ModificationMedia, Recadrage)
│   ├── domaine/             # Media (entité), Emplacement (ratio, formats), Recadrage, VarianteMedia,
│   │                        #   MediasService (envoi, modification, suppression), NettoyageMedias (@Scheduled)
│   └── infra/               # StockageMediasFichiers (existant, + lister(prefixe)), MediaRepository, ControleFichier (octets magiques,
│                            #   pixels), TraitementImage (redressement, métadonnées, versions), AssainisseurSvg,
│                            #   LimiteEnvois (Bucket4j), AutorisationsMediasSecurite
├── commun/ …                # inchangé (ActiviteEffectuee, ErreurApi)
api/src/main/resources/
├── application.yml          # multipart 15 Mo / 16 Mo, cjd.medias.* (qualités, pixels max, délai de grâce 30 j)
└── db/migration/V003__medias.sql
api/src/test/java/mr/cjd/site/medias/   # un test d'intégration Testcontainers par scénario + tests unitaires
                                        #   (traitement, SVG piégés, métadonnées GPS)

web/projects/ui/src/lib/
├── media-picker/            # cjd-media-picker : choix, conversion HEIC, progression, réessayer, aperçu, descriptions
├── media-recadrage/         # cjd-media-recadrage : cadre à ratio fixe, glisser, zoom, clavier
├── image/                   # cjd-image : <picture> WebP + JPEG, srcset, alt, repère de description absente
└── media.service.ts         # envoi (progress), PATCH, DELETE ; types générés depuis l'OpenAPI
web/projects/site/src/i18n/fr.json, ar.json   # + image.descriptionAbsente
web/e2e/medias.spec.ts       # parcours P1 : photo de 6 Mo depuis un écran de test
infra/Caddyfile              # + 404 sur /media/prive/*, en-tête CSP sandbox sur les SVG
```

**Structure Decision**: web application, structure existante du monorepo ; le code métier vit dans le module Modulith
`medias` (ADR-0001), qui ne dépend que de `commun` et d'`auth` (identité de l'auteur) ; les modules de contenu dépendent de
`medias.api`, jamais l'inverse.

## Périmètre : ce que cette spec livre et ce qui revient aux autres

| Exigence | Livré par la SPEC 003 | Repris par |
|---|---|---|
| FR-001 à FR-008, FR-010, FR-012 à FR-015, FR-017 | Intégralement (API + sélecteur + composant d'affichage) | — |
| FR-009 (blocage de publication sans description FR) | Règle et API : `MediasApi.sansDescriptionFr(ids)`, message d'erreur, indicateur dans le picker | SPEC 004, 006, 007, 010 : appeler la règle dans leur « Publier » |
| FR-011 / FR-016 (usage d'un média) | Contrat `FournisseurUsageMedias`, refus 409, nettoyage nocturne ; testés avec un fournisseur factice | SPEC 004, 006, 007, 010 : implémenter le fournisseur de leur module (une classe chacun) |
| FR-007 côté site | `cjd-image` + noms de fichiers versionnés + en-têtes Caddy | SPEC 004, 006, 007, 008 : utiliser `cjd-image` |
| Logo du club (SPEC 002) | Le picker accepte l'emplacement `LOGO_CLUB` (SVG compris) | **Reprise ultérieure** : brancher l'écran des paramètres sur le picker et migrer l'actuel `logo/<uuid>.png`. Hors de cette spec (aucune modification du module `parametres`). |
| Contrôle de la taille du logo | — | **À corriger ici** : voir « Effets sur la SPEC 002 » |
| Service local de `/media` (développement) | `ServiceMediasLocal`, désactivé par défaut (`CJD_MEDIAS_SERVIR`), `prive/` toujours refusé | — (jamais en production : Caddy sert `/media`) |
| Test de garde sur les usages | `FournisseurUsageMedias` | **SPEC 004, 006, 007, 010 : chaque module de contenu DOIT fournir son bean et le tester**, sinon le nettoyage supprimerait au bout de 30 jours des médias réellement utilisés |

### Effets sur la SPEC 002

Passer la limite multipart globale de 2 Mo à 15 Mo (`application.yml`) supprimerait la borne de 2 Mo du logo des
paramètres, qui s'appuyait sur elle. Cette spec ajoute donc un contrôle de taille explicite (2 Mo) dans
`ParametresAdminController` (une ligne + un test) : seul changement au module `parametres`.

## Dépendances à valider

| Dépendance | Rôle | Justification | Écartée |
|---|---|---|---|
| `thumbnailator` | Redimensionnement, orientation EXIF | Prévue par la spec technique §4.1 | `imgscalr` (non maintenu) |
| `imageio-jpeg` (TwelveMonkeys) | JPEG hors norme (CMYK, profils) | Prévue par la spec technique §4.1 | — |
| `com.twelvemonkeys.imageio:imageio-webp` | **Lire** le WebP reçu (Java pur) | Ajoutée après la revue de sécurité B1 : le lecteur natif de `webp-imageio` est vulnérable (CVE-2023-4863) et n'est plus utilisé | — |
| `org.sejda.imageio:webp-imageio` | **Écrire** le WebP (lecteur natif désenregistré) | TwelveMonkeys lit le WebP mais ne l'écrit pas ; aucun encodeur WebP en Java pur libre. Licence Apache 2.0, libwebp embarquée (Linux x86-64 / arm64) | JDeli (commercial) ; ne produire que du JPEG (contredit FR-003) ; `cwebp` en sous-processus (dépendance système) |

**Question pour vous** : accepter cette bibliothèque native (écart à « Java pur » de la spec technique §4.1, principe
VIII « simple à exploiter ») ? Si non, repli : versions JPEG seulement, avec une mise à jour de FR-003. La version exacte
est à vérifier sur Maven Central au démarrage. **Aussi** : relever `deploy.resources.limits.memory` de `infra/compose.yml`
de 768 Mo à 1 Go (décodage d'une photo de 40 Mpx) — modification d'infrastructure, non faite sans votre accord.

### Repli si la bibliothèque WebP est refusée

Les versions sont alors **JPEG seulement** (480 / 960 / 1600 px). À modifier avant d'implémenter :

| Document | Changement |
|---|---|
| `spec.md` | FR-003 : « des versions … en JPEG » (WebP retiré) ; hypothèse : le WebP reste accepté **en entrée** (lecture par TwelveMonkeys), jamais produit |
| `tasks.md` | T001 (pas de `webp-imageio` ; ajouter `imageio-webp` de TwelveMonkeys pour lire le WebP), T005 (a), T022, T024 (seuil sur le JPEG seul, qualité réglée plus bas si besoin), T028 (aucun encodage WebP), T031 et T034 (`<picture>` sans `<source>` WebP, seulement `srcsetJpeg`) |
| `data-model.md` | `variantes` : format `jpg` seulement ; `ImagePublique` sans `srcsetWebp` |
| `plan.md`, `research.md` | R-01 devient « JPEG seul » ; le tableau « Dépendances à valider » perd sa troisième ligne ; la ligne « Bibliothèque native » de Complexity Tracking disparaît |

Conséquence : pages un peu plus lourdes (SC-001 plus difficile à tenir avec le JPEG seul).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Bibliothèque native WebP (principe VIII) | FR-003 impose le WebP ; aucun encodeur libre en Java pur | Servir du JPEG seul alourdirait les pages mobiles et contredirait la spec |
| Assainisseur SVG écrit à la main | Aucune bibliothèque Java d'assainissement SVG maintenue et légère ; OWASP Sanitizer cible le HTML | Rastériser le SVG supprime l'intérêt du logo vectoriel (FR-008) |
