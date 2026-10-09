# Implementation Plan: Paramètres du site

**Branch**: `002-parametres-site` | **Date**: 2026-10-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-parametres-site/spec.md`

## Summary

Un administrateur renseigne depuis `/admin/parametres` les numéros de don, coordonnées, identité de l'association,
logo, réseaux et destinataire des messages ; le site public les reflète en moins de 60 s sans publication.
Approche : table clé/valeur `parametre` alimentée par la migration `V002` avec un catalogue figé de 17 clés (aucune
valeur inventée) ; validation et normalisation par type (téléphone, e-mail, URL, date) dans le domaine ; enregistrement
atomique d'un lot de valeurs ; une entrée de journal par champ modifié (événement `ActiviteEffectuee`, valeurs omises
pour les champs sensibles) ; lecture publique `GET /api/public/parametres` mise en cache Caffeine et vidée à
l'enregistrement ; logo téléversé, vérifié et réencodé, stocké via l'interface `StockageMedias` (ADR-0003). Le module
`parametres` expose aussi une `api` de lecture (destinataire des messages, compteur) pour `messages` et `tableaudebord`.
Décisions et alternatives : [research.md](research.md).

## Technical Context

**Language/Version**: Java 25 (LTS) pour l'API ; TypeScript 6 pour le front (Node.js ≥ 24.15)

**Primary Dependencies**:
  - API : Spring Boot 4.1 — Web MVC, Security, Data JPA, Validation, Modulith, Flyway (déjà au `pom.xml`).
    *Ajoutées par cette spec, déjà prévues par la spec technique §7.3* : `spring-boot-starter-cache` et
    `com.github.ben-manes.caffeine:caffeine` (cache `parametres-public`). Aucune autre.
  - Front : Angular 22 (standalone, signals, zoneless), Reactive Forms typés, Transloco (site), Tailwind CSS 4.
    **Aucune dépendance front ajoutée.**

**Storage**: PostgreSQL 18 (table `parametre`) ; fichier du logo sur le volume médias via `StockageMedias`

**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL), Spring Modulith verify ; Vitest
  (Angular) ; Playwright (parcours P1 : numéros de don) ; axe-core (écran des paramètres)

**Target Platform**: Linux VPS ; V1 Docker Compose ; V2 Kubernetes

**Project Type**: web — monorepo `api/` (Maven) + `web/` (`admin`, `site`)

**Performance Goals**: lecture publique p95 < 50 ms (cache) ; enregistrement p95 < 200 ms hors logo ;
  modification visible sur le site ≤ 60 s (FR-004, SC-003)

**Constraints**: backoffice en français seulement (spec technique §9.2) ; WCAG 2.2 AA ; mobile d'abord (390 px) ;
  textes du site uniquement dans `fr.json` / `ar.json` ; propriétés CSS logiques ; une seule instance d'API
  (cache en mémoire) ; aucune valeur réelle (numéro, e-mail) dans le dépôt

**Scale/Scope**: 17 paramètres, 1 écran d'administration (`/admin/parametres`, 4 sections), 1 lecture publique,
  1 composant d'affichage de numéro de don côté `site`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Nom et siège en paires FR / AR ; « Copier le numéro » et sa confirmation dans `fr.json` **et** `ar.json`. Backoffice en français seulement (§9.2). |
| II. Mobile et desktop à égalité | ⚠️ | Sections repliables à 390 px, un seul bouton « Enregistrer » collant en bas, zones tactiles ≥ 44 px. Écart v1.2 : parité desktop (1440 px, défilement 360-1920 px) à traiter par les specs 017 et 019. |
| III. Sobre en données | ✅ | Réponse publique < 2 Ko, mise en cache ; logo réduit à 1024 px max ; aucune dépendance front. |
| IV. Accessible (WCAG 2.2 AA) | ✅ | Libellé et aide par champ, erreurs liées au champ (`aria-describedby`) et focus sur la première en erreur, test axe. |
| V. Rien d'inventé | ✅ | Catalogue sans valeur par défaut ; repère affiché tant que vide ; compteur des repères restants (FR-005). |
| VI. Le bureau garde la main | ✅ avec écart | Journal de chaque champ modifié (FR-006). **Écart voulu et déjà dans la spec** : les paramètres n'ont ni brouillon ni « Publier » (FR-004) ; l'enregistrement vaut mise en ligne. |
| VII. Sécurité par défaut | ✅ | Routes admin réservées à `ADMIN`, CSRF hérité de 001, URL limitées à `http(s)`, logo vérifié par octets magiques et réencodé, destinataire des messages absent de l'API publique. |
| VIII. Simple à exploiter | ✅ | Aucun nouveau service ; seul le dossier du logo est ajouté au volume médias déjà sauvegardé. |
| IX. Testé avant d'être livré | ✅ | Chaque scénario d'acceptation → un test (table dans `quickstart.md`). |
| X. Fidèle aux maquettes | ⚠️ à vérifier | Écran « BO · Paramètres » à relire dans `docs/design/ecrans` avant l'implémentation (tâche dédiée). |
| Règle : textes visibles hors `fr.json`/`ar.json` | ✅ | Seul `site` est concerné : clés `don.copier` et `don.copie`. Les repères `[…]` viennent de l'API (donnée, pas texte d'interface). |
| Règle : CSS physique interdite | ✅ | Utilitaires logiques dans `admin`, `site` et `ui`. |
| Règle : `/api/admin/**` 401 sans session, 403 pour un éditeur | ✅ | Tests dédiés sur les 4 routes de cette spec (voir `quickstart.md`). |
| Règle : migrations rejouées sur base vide | ✅ | `V002__parametres.sql` rejouée par Testcontainers. |
| Règle : dépendance front sans justification | ✅ | Aucune. |

**Post-conception** : mêmes verdicts. Deux écarts à valider ci-dessous (module `medias`, périmètre du site).

## Project Structure

### Documentation (this feature)

```text
specs/002-parametres-site/
├── plan.md              # Ce fichier
├── research.md          # Décisions et alternatives
├── data-model.md        # Table, catalogue des 17 clés, règles de validation
├── quickstart.md        # Validation de bout en bout + correspondance scénarios → tests
├── contracts/
│   └── parametres-api.yaml   # OpenAPI 3.1 : /api/public/parametres, /api/admin/parametres[/logo|/resume]
├── checklists/requirements.md
└── tasks.md             # Produit par /speckit-tasks (pas par cette commande)
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── parametres/
│   ├── api/                 # ParametresApi (destinataire des messages, WhatsApp, compteur) + DTO publics ; @NamedInterface("api")
│   ├── web/                 # ParametresAdminController, ParametresPublicsController, DTO record
│   ├── domaine/             # Parametre, CleParametre (catalogue), TypeParametre, GroupeParametre, normaliseurs
│   │                        #   (téléphone, URL, e-mail, date), ParametresService (lot atomique, journal, éviction)
│   └── infra/               # ParametreRepository (JPA), CachePublic (Caffeine), TraitementLogo
├── medias/
│   ├── api/                 # StockageMedias (interface ADR-0003) ; @NamedInterface("api")
│   └── infra/               # StockageMediasFichiers (volume, racine cjd.medias.racine)
├── auth/api/NomsUtilisateurs.java   # ajout : noms d'affichage par identifiant (pour « modifié par »)
├── commun/Langue.java       # ajout : fr | ar, partagé avec publique et messages
└── commun/ …                # inchangé : ActiviteEffectuee et JournalEcouteur de la SPEC 001
api/src/main/resources/
├── application.yml          # + cache Caffeine, limite multipart logo (2 Mo), cjd.medias.racine
└── db/migration/V002__parametres.sql
api/src/test/java/mr/cjd/site/parametres/   # un test d'intégration Testcontainers par scénario + tests unitaires des normaliseurs

web/projects/admin/src/app/pages/parametres/
├── parametres.ts|html       # écran : 4 sections repliables, bouton Enregistrer collant, badge « N champs à compléter »
├── parametres.service.ts    # GET/PUT/POST logo, signal du compteur
└── parametres.models.ts
web/projects/site/src/app/
├── parametres/parametres.service.ts   # lecture SSR de /api/public/parametres?lang= (TransferState)
├── parametres/formats.ts              # groupement XX XX XX XX, lien wa.me (fonctions pures, testées)
└── composants/numero-don/             # texte groupé + bouton « Copier le numéro »
web/projects/site/src/i18n/fr.json, ar.json   # + don.copier, don.copie
web/e2e/parametres.spec.ts             # parcours P1
```

**Structure Decision**: web application, structure existante du monorepo ; le code métier vit dans le module
Modulith `parametres` (ADR-0001). Le module `medias` reçoit seulement l'interface `StockageMedias` et son
implémentation fichiers : la SPEC 003 y ajoutera la table `media`, les redimensionnements et le sélecteur.

## Périmètre : ce que cette spec livre et ce qui revient aux autres

| Exigence | Livré par la SPEC 002 | Repris par |
|---|---|---|
| FR-001…FR-009, FR-012, FR-013 | Intégralement (API + écran d'administration) | — |
| FR-003, FR-010, FR-014 côté site | Données prêtes (repère, valeur formatée) + composant `numero-don` + helpers de format et de lien WhatsApp, testés en isolation | SPEC 004 / 008 : placer le composant dans « Faire un don », le pied de page et l'en-tête |
| FR-011 | Lecture `ParametresApi.destinataireMessages()` testée | SPEC 009 : envoi de la copie, conservation du message, tolérance aux échecs |
| FR-005 sur le tableau de bord | Route `GET /api/admin/parametres/resume` + `ParametresApi.champsACompleter()` | SPEC 011 : affichage sur le tableau de bord |
| SC-002 (aucun `[…]` dans le HTML) | Test sur la réponse publique complète (aucun repère quand tout est renseigné) | SPEC 008 : même contrôle sur le HTML rendu des pages |

Ces reports sont dus à l'ordre des specs (004, 008, 009, 011 viennent après) ; ils sont inscrits dans les
hypothèses de la spec.

## Dépendances à valider

| Dépendance | Raison | Statut |
|---|---|---|
| `spring-boot-starter-cache` + Caffeine | Cache public vidé à l'enregistrement (spec technique §7.3) | Listée dans la spec technique ; version gérée par le BOM Spring Boot |
| Dépendance Modulith `parametres → medias` | Le logo passe par `StockageMedias` (ADR-0003) | **Hors schéma §7.1 : à valider** ; limitée au package `medias.api`, sans cycle (`medias → commun` seulement). Alternative rejetée : stocker le logo dans `parametres`, ce qui contourne l'ADR-0003. |

## Points à valider

1. **Dépendance `parametres → medias`** (ci-dessus) : mettre à jour le schéma de la spec technique §7.1.
2. **Formats de logo : PNG et JPEG seulement** (R-05). Le SVG exige un assainisseur absent de la liste des
   dépendances ; il sera ajouté par la SPEC 003 si le bureau fournit un logo vectoriel. La spec est ajustée en
   conséquence.
3. **Adresses e-mail classées « sensibles »** (R-06) : le contrat du journal interdit les adresses dans le libellé.
4. **Délai de 60 s** (R-04) : budget partagé avec le cache SSR du site ; à confirmer par la SPEC 008.
5. **Dérogation `Cache-Control`** : `GET /api/public/parametres` répond `max-age=30`, et non les 60 s de `api/CLAUDE.md` et de la spec technique §7.4, pour tenir la limite de 60 s de bout en bout (SC-003). Vérifié par un test.
6. **Extension de `auth.api`** : `NomsUtilisateurs` (nom d'affichage par identifiant) pour afficher « modifié par » sans lire les tables de `auth` ; `Langue` ajouté à `commun`.

## Complexity Tracking

Aucune violation de la constitution à justifier (l'absence de « Publier » est voulue par la spec, FR-004).
