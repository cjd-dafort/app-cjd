---

description: "Tâches de la SPEC 003 — Gestion des médias (photos et logos)"
---

# Tasks: Gestion des médias (photos et logos)

**Input**: documents de `/specs/003-gestion-medias/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/medias-api.yaml, quickstart.md

**Prerequisites**: plan.md et spec.md (présents), constitution v1.0.0, SPEC 001 livrée (sessions, rôles `ADMIN` / `EDITEUR`, journal), SPEC 002 livrée (`StockageMedias`, `TraitementLogo`)

**Tests**: INCLUS — la constitution (principe IX) exige qu'« un scénario d'acceptation devienne un test automatisé ». Écrire chaque test avant son implémentation et vérifier qu'il échoue. La table scénarios → tests est dans `quickstart.md`.

**Organization**: tâches groupées par user story ; chaque story est livrable et testable seule (voir « Dépendances »).

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance en cours)
- **[Story]** : US1 à US5 (voir spec.md)
- Paquet Java racine : `api/src/main/java/mr/cjd/site/` (abrégé `site/`) ; tests : `api/src/test/java/mr/cjd/site/` (abrégé `test/`)
- Front admin : `web/projects/admin/src/app/` (abrégé `admin/`) ; bibliothèque partagée : `web/projects/ui/src/lib/` (abrégé `ui/`) ; front site : `web/projects/site/src/` (abrégé `site-web/`)
- Noms métier en français, mots-clés techniques en anglais ; commentaires et messages en français
- Les tests d'intégration héritent de `MediasIntegrationTest` (T018), qui étend `AuthIntegrationTest` (PostgreSQL 18, `sessionOuverte("ADMIN")`, `sessionOuverte("EDITEUR")`, `ClientHttp`)

## Phase 1: Setup

**Purpose**: dépendances, configuration, vérifications de risques avant d'écrire du code

- [X] T001 **Obtenir l'accord de l'utilisateur** sur la bibliothèque native WebP (plan.md « Dépendances à valider ») ; sans accord, appliquer le **repli JPEG seul** (plan.md « Repli si la bibliothèque WebP est refusée ») et sauter la dépendance `webp-imageio` ci-dessous. Puis ajouter à `api/pom.xml` : `net.coobird:thumbnailator`, `com.twelvemonkeys.imageio:imageio-jpeg`, `org.sejda.imageio:webp-imageio` et (après la revue de sécurité B1) `com.twelvemonkeys.imageio:imageio-webp` (versions figées après vérification sur Maven Central, propriétés `<thumbnailator.version>` etc. comme `bucket4j.version`). Aucune autre dépendance, aucune dépendance front.
- [X] T002 [P] Compléter `api/src/main/resources/application.yml` : `spring.servlet.multipart.max-file-size: 15MB` et `max-request-size: 16MB` (remplace 2MB / 3MB, SPEC 002) ; section `cjd.medias` : `racine` et `url-base` (existants), `pixels-max: 40000000`, `qualite-webp: 75`, `qualite-jpeg: 78`, `qualite-original: 95`, `delai-nettoyage: 30d`, `envois-par-minute: 20`
- [X] T003 Ajouter dans `site/parametres/web/ParametresAdminController.java` un contrôle explicite de **2 Mo** sur `POST /api/admin/parametres/logo` (413 « Le fichier dépasse 2 Mo », même gabarit que le message des médias) — la limite multipart globale passant à 15 Mo, elle ne protège plus ce logo (plan.md « Effets sur la SPEC 002 ») ; compléter `test/parametres/LogoTests.java` avec `unLogoDeTroisMoEstRefuse`
- [X] T004 [P] Créer les dossiers `site/medias/{web,domaine}/`, `ui/media-picker/`, `ui/media-recadrage/`, `ui/image/`, `test/medias/` ; le module `medias` ne dépend que de `commun` et `auth` : vérifier `ModulesTests` (frontières Modulith) à chaque fin de phase
- [X] T005 [P] **Spike d'une heure** (R-01, R-05), résultat noté en fin de `research.md` : dans un test jetable `test/medias/infra/SpikeImagesTests.java`, vérifier (a) écriture et relecture WebP via `ImageIO` avec `webp-imageio` sur l'image `eclipse-temurin:25-jre` (glibc), (b) redressement EXIF par Thumbnailator pour les 8 orientations, (c) conversion d'une image Display P3 en sRGB avant retrait du profil. Si (a) échoue → reprendre T001 ; si (c) échoue → noter l'écart accepté dans R-05
- [X] T006 [P] Relire les maquettes `docs/design/ecrans/BO-Mobile-Action.jpg`, `BO-Mobile-Bureau.jpg`, `BO-Mobile-Page.jpg` et `docs/design/jetons.md` : noter dans `research.md` (R-12) l'aspect du bloc photo (aperçu, bouton « Recadrer », champs de description, barre de progression) à respecter ; principe X

---

## Phase 2: Foundational (bloque toutes les stories)

**Purpose**: schéma, entité, règles de domaine partagées, sécurité, outils de test

**⚠️ CRITICAL**: aucune story ne démarre avant la fin de cette phase

- [X] T007 Créer `api/src/main/resources/db/migration/V003__medias.sql` (une seule migration, jamais modifiée une fois commitée) : table `media` exactement comme data-model.md — `id uuid PRIMARY KEY`, `nom_origine text NOT NULL`, `type_mime text NOT NULL CHECK (type_mime IN ('image/jpeg','image/png','image/webp','image/svg+xml'))`, `emplacement text NOT NULL CHECK (emplacement IN ('ACCROCHE','ACTION','ACTUALITE','PORTRAIT','LOGO_CLUB','LOGO_PARTENAIRE'))`, `largeur int NOT NULL`, `hauteur int NOT NULL`, `poids int NOT NULL`, `cle_original text NULL`, `recadrage jsonb NULL`, `revision int NOT NULL DEFAULT 1`, `variantes jsonb NOT NULL`, `alt_fr text NULL`, `alt_ar text NULL`, `inutilise_depuis timestamptz NULL`, `televerse_par uuid NOT NULL REFERENCES utilisateur(id)`, `created_at timestamptz NOT NULL`, `updated_at timestamptz NOT NULL`, `updated_by uuid NOT NULL REFERENCES utilisateur(id)`, `version int NOT NULL DEFAULT 0` ; contraintes `CHECK (largeur >= 0 AND hauteur >= 0 AND poids > 0 AND poids <= 15728640)` et `CHECK (type_mime <> 'image/svg+xml' OR emplacement IN ('LOGO_CLUB','LOGO_PARTENAIRE'))` ; index sur `inutilise_depuis` et sur `televerse_par`
- [X] T008 [P] Test `test/medias/MigrationV003Tests.java` : la migration s'applique sur base vide ; le `CHECK` refuse un SVG sur l'emplacement `ACTION`, un poids de 15 728 641 octets et un type `image/gif`
- [X] T009 Adapter `test/auth/AuthIntegrationTest.java` (`remiseAZero`) : avant `delete from utilisateur`, exécuter `delete from media` (les clés étrangères `televerse_par` et `updated_by` feraient sinon échouer la suppression des comptes dans tous les tests d'authentification)
- [X] T010 [P] Créer `site/medias/domaine/Emplacement.java` : énumération des 6 valeurs de data-model.md, chacune avec son ratio (`3:2` pour `ACCROCHE`, `ACTION`, `ACTUALITE` ; `1:1` pour `PORTRAIT`, `LOGO_CLUB`, `LOGO_PARTENAIRE`) et `accepteSvg()` (vrai pour `LOGO_CLUB`, `LOGO_PARTENAIRE` seulement) ; test unitaire `test/medias/domaine/EmplacementTests.java`
- [X] T011 [P] Créer `site/medias/domaine/Recadrage.java` (`record x, y, l, h`) avec `valider(Emplacement, int largeurOriginal, int hauteurOriginal)` : zone entièrement dans l'image, ratio égal à celui de l'emplacement à ±1 px, `l >= 32` (R-08), et `centre(Emplacement, largeur, hauteur)` pour le recadrage par défaut ; test unitaire `test/medias/domaine/RecadrageTests.java` (zone hors image, ratio faux, trop petit, centrage 3:2 sur portrait et sur paysage, 1:1)
- [X] T012 [P] Créer `site/medias/domaine/VarianteMedia.java` (`record largeur, hauteur, format, cle, poids`, format ∈ `webp`, `jpg`, `svg`) et le convertisseur JSON de la colonne `variantes` (jamais de clé commençant par `prive/`) ; test `test/medias/domaine/VarianteMediaTests.java`
- [X] T013 Créer l'entité `site/medias/domaine/Media.java` (colonnes de `V003`, `@Version`, valeurs de `Emplacement`) et `site/medias/infra/MediaRepository.java` (JPA ; requêtes : tous les médias à balayer, médias dont `inutilise_depuis` est antérieur à une date)
- [X] T014 [P] Créer `site/medias/domaine/ClesStockage.java` : fabrique les clés de R-03 — versions `{aaaa}/{mm}/{uuid}-r{révision}-{largeur}.{webp|jpg}`, SVG `{aaaa}/{mm}/{uuid}-r1.svg`, original `prive/{aaaa}/{mm}/{uuid}.{jpg|png}` ; `{aaaa}/{mm}` pris dans l'horloge `Clock` (fuseau `Africa/Nouakchott`) ; test unitaire `test/medias/domaine/ClesStockageTests.java` (le nom d'origine n'entre jamais dans une clé ; passage de mois)
- [X] T015 [P] Créer `test/medias/FabriqueImages.java` (aide de test, aucun binaire commité) : produit en code (a) un JPEG de 12 Mpx **réaliste** (dégradés, textures et détails fins, un peu de bruit — pas du bruit blanc, voir T024) avec segment APP1 EXIF contenant des étiquettes GPS et une orientation choisie (1 à 8), (b) un PNG avec bloc `eXIf` GPS, (c) un WebP avec bloc `EXIF` RIFF GPS, (d) un faux JPEG (texte), (e) un en-tête HEIC (`ftypheic`), (f) un SVG propre, (g) les SVG piégés de R-07 (script, `onload`, `foreignObject`, `href="javascript:"`, entité externe, `<use href="http://…">`, `style` avec `url(`), (h) une image déclarant 50 millions de pixels ; test `test/medias/FabriqueImagesTests.java` (chaque fichier produit est relu correctement par les outils attendus)
- [X] T016 Créer `site/medias/infra/AutorisationsMediasSecurite.java` (modèle : `site/parametres/infra/AutorisationsParametresSecurite.java`) : `/api/admin/medias` et `/api/admin/medias/**` exigent une session avec le rôle `ADMIN` **ou** `EDITEUR` (FR-012) ; aucune route n'est réservée à l'administrateur
- [X] T017 [P] Créer `site/medias/infra/LimiteEnvois.java` (Bucket4j en mémoire, **20 envois par minute et par utilisateur**, réglage `cjd.medias.envois-par-minute`, lève `ErreurApi.tropDeDemandes(secondes)` → 429 + `Retry-After`) ; test unitaire `test/medias/infra/LimiteEnvoisTests.java`
- [X] T018 Créer `test/medias/MediasIntegrationTest.java` (étend `AuthIntegrationTest`) : racine de médias temporaire (`MEDIAS` de la classe mère), `ClientHttp` multipart pour envoyer un fichier et un emplacement, aides `envoyer(fichier, emplacement)`, `fichiersStockes()` (parcours du dossier) et lecture des événements `ActiviteEffectuee` ; nettoyage des fichiers entre tests
- [X] T019 [P] Étendre `site/commun/ErreurApi.java` (si absent) avec des fabriques pour les refus de cette spec : `fichierTropGros()` (413 « Le fichier dépasse 15 Mo »), `typeNonAccepte(String detail)` (415), `imageIllisible()` (422 « Ce fichier n'est pas une image lisible. »), `imageTropGrande()` (422 « L'image est trop grande (40 millions de pixels au maximum). »), `mediaUtilise(List<UsageMedia>)` (409) ; **adapter le gestionnaire existant** `fichierTropLourd` de `site/commun/ErreursHandler.java` qui écrit en dur « Le fichier est trop lourd (2 Mo au maximum). » : pour `/api/admin/medias/**` le détail devient « Le fichier dépasse 15 Mo », pour `/api/admin/parametres/logo` il reste « 2 Mo » (limite lue dans la configuration, pas écrite deux fois) ; tests `test/commun/ErreurApiMediasTests.java` et un cas dans `test/parametres/LogoTests.java` (message « 2 Mo » conservé)
- [X] T020 [P] Créer `ui/media.service.ts` et `ui/media.models.ts` : types `Media`, `Recadrage`, `ModificationMedia`, `Emplacement` (générés depuis `contracts/medias-api.yaml` avec `openapi-typescript`, comme prévu par `web/CLAUDE.md`), méthodes `envoyer(fichier, emplacement)` (`reportProgress: true`, renvoie un flux d'événements progression/terminé), `lire(id)`, `modifier(id, modification)`, `supprimer(id)` ; test Vitest `media.service.spec.ts` (HttpTestingController : corps multipart, jeton CSRF, progression)

**Checkpoint**: la table, l'entité, les règles d'emplacement et de recadrage, la sécurité et les outils de test existent ; les stories peuvent commencer.

---

## Phase 3: User Story 1 — Ajouter une photo depuis le téléphone (Priority: P1) 🎯 MVP

**Goal**: un membre du bureau choisit une photo de téléphone ; elle est contrôlée, redressée, débarrassée de ses métadonnées, conservée en privé, déclinée en 480 / 960 / 1600 px WebP et JPEG, affichée en aperçu puis sur le site recadrée et légère.

**Independent Test**: depuis la page d'essai du backoffice, envoyer une photo de 6 Mo (portrait, EXIF GPS) à l'emplacement `ACTION` ; l'aperçu est droit ; aucun fichier stocké ne contient de GPS ; la version 960 WebP pèse moins de 150 Ko.

### Tests (à écrire d'abord)

- [X] T021 [P] [US1] Test unitaire `test/medias/infra/ControleFichierTests.java` : type réel par octets magiques (JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF….WEBP`) ; un faux JPEG et un `.txt` renommé `.jpg` → 415 « Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP). » ; un HEIC → 415 « Les photos HEIC doivent être converties en JPEG avant l'envoi. » ; fichier de 15 728 641 octets → 413 avec le message « Le fichier dépasse 15 Mo » (et non « 2 Mo ») ; image déclarant plus de 40 000 000 pixels → 422 **avant** tout décodage ; image tronquée → 422 « Ce fichier n'est pas une image lisible. »
- [X] T022 [P] [US1] Test unitaire `test/medias/infra/TraitementImageTests.java` : `unePhotoPortraitAvecOrientationExifEstRedressee` (les 8 orientations donnent une image droite, dimensions échangées pour 5 à 8) ; `aucunFichierStockeNeContientDeCoordonneesGps` pour JPEG, PNG et WebP — original **et** toutes les versions, recherche du marqueur EXIF et des étiquettes GPS (SC-002) ; `lesVersionsNExcedentJamaisLaLargeurDeLaZoneRecadree` (zone de 1200 px → 480 et 960 seulement ; zone de 300 px → une seule version de 300 px) ; `sansRecadrageLaZoneEstCentree` ; les 4 à 6 fichiers sont produits dans les deux formats ; l'original est un JPEG (qualité 95) sans transparence et un PNG avec transparence
- [X] T023 [P] [US1] Test d'intégration `test/medias/EnvoiMediasTests.java` (un test par scénario de quickstart.md) : `unEditeurPeutEnvoyerUnePhotoJpegPngOuWebp` (201, `Location`, variantes listées), `unFichierTropGrosOuQuiNEstPasUneImageEstRefuse`, `unFauxJpegEstRefuseParSesOctetsMagiques`, `unHeicEstRefuseAvecUnMessageExplicite`, `lOriginalEstConserveEnPriveEtJamaisExpose` (aucune réponse de l'API ne contient `prive/`), `plusDeVingtEnvoisParMinuteSontRefuses` (429), `toutesLesRoutesDEnvoiRepondent401SansSession` (POST et GET), `lEnvoiEstInscritAuJournal` (`media.envoye`, libellé sans chemin disque), `deuxEnvoisDuMemeFichierDonnentDeuxMedias`, `unEditeurNePeutPasEnvoyerLeLogoDuClub` (403, rien d'écrit) et `unAdministrateurPeutEnvoyerLeLogoDuClub` (201)
- [X] T024 [P] [US1] Test d'intégration `test/medias/PoidsMobileTests.java` : `unePhotoDeCinqMoEstServieSousCentCinquanteKoSurMobile` — photo synthétique **réaliste** de 12 Mpx (dégradés, textures et détails fins produits par `FabriqueImages`, pas du bruit blanc qui ne se compresse pas) : la version 960 **WebP** (celle que choisit un navigateur mobile) pèse moins de 150 Ko — SC-001 — et la version 960 JPEG (repli) aussi ; en cas d'échec baisser `qualite-webp` / `qualite-jpeg`, jamais le seuil ; ajouter une assertion large sur le temps de traitement (moins de 10 s sur l'intégration continue, objectif de 4 s du plan)
- [X] T025 [P] [US1] Test Vitest `ui/media-picker/media-picker.spec.ts` : choix d'un fichier → barre de progression (`role="progressbar"`, `aria-valuenow`) puis aperçu ; refus affiché sans appel réseau pour un fichier de plus de 15 Mo ; `ConversionHeic` (une photo `image/heic` est exportée en JPEG par canevas ; navigateur sans décodeur → message de R-02) ; échec réseau → bouton « Réessayer » rejoue l'envoi avec le même fichier et le formulaire parent n'est pas modifié (US1-3)
- [X] T026 [P] [US1] Test Playwright `web/e2e/medias.spec.ts` (parcours P1, émulation 390 px) : sur `/admin/essai-medias`, envoyer une photo de ~6 Mo → progression, aperçu droit ; fichier trop gros → message clair ; coupure réseau simulée → « Réessayer » → succès

### Implémentation

- [X] T027 [US1] Créer `site/medias/infra/ControleFichier.java` : règles de R-06 — détection du type par octets magiques (ignore `Content-Type` et extension), refus du HEIC (`ftyp` `heic`, `heix`, `mif1`) avec le message dédié, taille ≤ 15 Mo (`poids <= 15728640`), lecture de l'en-tête pour largeur × hauteur et refus au-delà de `cjd.medias.pixels-max` (40 000 000) avant décodage ; le SVG est traité en US4 (ici : renvoie un type `SVG` sans l'assainir)
- [X] T028 [US1] Créer `site/medias/infra/TraitementImage.java` : décodage (TwelveMonkeys JPEG, `webp-imageio`, `ImageIO` pour PNG), redressement EXIF (Thumbnailator), conversion en sRGB si profil large (R-05), réencodage de l'original **sans aucune métadonnée** (JPEG q95 sans transparence, PNG avec), fabrication des versions {480, 960, 1600} ≤ largeur de la zone recadrée en WebP (`qualite-webp`) et JPEG progressif (`qualite-jpeg`), jamais d'agrandissement, une seule version à la largeur de la zone si elle est inférieure à 480 (R-09) ; **un seul traitement à la fois** (sémaphore, attente 5 s puis `ErreurApi.tropDeDemandes(5)`), comme `TraitementLogo`
- [X] T029 [US1] Créer `site/medias/domaine/MediasService.java` — `envoyer(fichier, emplacement, auteur)` : limite d'envois (T017), contrôle (T027), traitement (T028), écriture de l'original `prive/…` puis des versions via `StockageMedias`, ligne `media` (révision 1, `recadrage` nul, `alt_*` nuls, `inutilise_depuis` nul) ; si l'écriture d'un fichier ou de la ligne échoue, supprimer les fichiers déjà écrits (aucun fichier orphelin) ; refuser l'emplacement `LOGO_CLUB` à un utilisateur qui n'est pas `ADMIN` (403 « Accès réservé aux administrateurs », même libellé que la SPEC 001) ; publier `ActiviteEffectuee` `media.envoye` (libellé : nom d'origine assaini — caractères de contrôle retirés, 255 caractères max — et emplacement)
- [X] T030 [US1] Créer `site/medias/web/MediasAdminController.java` et les DTO `record` `site/medias/web/dto/MediaAdmin.java` : `POST /api/admin/medias` (multipart `fichier` + `emplacement`, 201 + `Location`) et `GET /api/admin/medias/{id}` (404 si inconnu), conformes à `contracts/medias-api.yaml` (`apercu` = URL de la version 960 ou la plus grande ; `ratio` dérivé de l'emplacement ; aucune clé `prive/`) ; erreurs en `ProblemDetail` français
- [X] T031 [P] [US1] Créer `site/medias/api/MediasApi.java` (interface, `@NamedInterface("api")` déjà en place), le `record` `site/medias/api/ImagePublique.java` (`src`, `srcsetWebp`, `srcsetJpeg`, `largeur`, `hauteur`, `alt`, `altAbsente`) et son implémentation `image(UUID, Langue)` : `src` = JPEG médian de repli, `srcset` = `url largeur w` séparés par des virgules, jamais une clé `prive/` ; test `test/medias/MediasApiTests.java` (`imagePubliqueListeLesVersionsAdaptees`, média inconnu → exception claire)
- [X] T032 [US1] Créer `ui/media-picker/conversion-heic.ts` : si le fichier est `image/heic` ou `image/heif` (type ou extension), le décoder avec `createImageBitmap`, l'exporter en JPEG (qualité 0,92) par un canevas ; si le navigateur échoue, lever l'erreur « Ce navigateur ne peut pas lire les photos HEIC. Envoyez la photo depuis le téléphone, ou convertissez-la en JPEG. » (R-02) ; l'attribut `accept` du champ fichier n'annonce pas le HEIC (iOS convertit alors lui-même)
- [X] T033 [US1] Créer le composant `cjd-media-picker` (`ui/media-picker/media-picker.ts|html`) : entrées `emplacement`, `media` (valeur), sorties `mediaChange` ; choix du fichier, contrôle immédiat du poids (15 Mo) et du type, conversion HEIC (T032), envoi avec barre de progression (`role="progressbar"`, texte « Envoi en cours… 42 % » annoncé), aperçu de la version 960, bouton « Réessayer » qui conserve le fichier en mémoire (US1-3), bouton de remplacement de la photo ; l'état du formulaire parent n'est jamais touché ; zones tactiles ≥ 44 px (`min-h-11`), propriétés CSS logiques uniquement, jetons de couleur, libellés en français, focus visible, `prefers-reduced-motion` respecté ; exporté par `ui/…/public-api.ts`
- [X] T034 [P] [US1] Créer le composant `cjd-image` (`ui/image/image.ts|html`) : entrée `image` (de type `ImagePublique`), rend `<picture><source type="image/webp" [srcset]="srcsetWebp" [sizes]="sizes"><img [src] [srcset]="srcsetJpeg" [sizes] [width] [height] [alt] loading="lazy" decoding="async"></picture>` ; entrée `priorite` (photo d'accroche : `loading="eager"`, `fetchpriority="high"`) ; entrée `libelleDescriptionAbsente` (texte du repère de description manquante, **fourni par le site depuis ses dictionnaires** : `ui` ne dépend pas de Transloco et ne contient aucun texte en dur, constitution I) ; **repli en cas d'erreur de chargement** (`onerror`, lien d'un média supprimé ou introuvable) : l'image est remplacée par un bloc neutre au même ratio, `role="img"` et `aria-label` = description, sans image cassée ni texte inventé ; `sizes` par défaut `(max-width: 640px) 100vw, 640px` ; compatible SSR (aucun accès à `window`) ; test Vitest `ui/image/image.spec.ts` ; exporté par `public-api.ts`
- [X] T035 [P] [US1] Créer la page d'essai `admin/pages/essai-medias/` (route `/admin/essai-medias`, **présente seulement hors production** : `isDevMode()` ou drapeau d'environnement) avec un `cjd-media-picker` par emplacement et le rendu `cjd-image` du résultat ; sert au Playwright (T026) et au parcours manuel de `quickstart.md`
- [X] T036 [US1] Mettre à jour `infra/Caddyfile` : dans le bloc `handle /media/*`, répondre **404** à `/media/prive/*` avant le `file_server` (`@prive path /media/prive/*` puis `respond @prive 404`) — R-04 ; ne pas modifier le reste ; vérifier à la main ou par le contrôle 11 de `quickstart.md` (aucune commande Docker sur le serveur sans accord)
- [X] T037 [US1] Faire passer T021 à T026 ; `./mvnw verify` et `npm run build && npm test` verts

**Checkpoint**: une photo de téléphone est envoyée, protégée, déclinée et affichable ; US1 est un MVP livrable seul.

---

## Phase 4: User Story 2 — Décrire l'image (Priority: P1)

**Goal**: chaque photo porte une description FR et AR ; l'absence de description française empêche la publication du contenu qui l'utilise ; l'absence de description arabe est signalée sans être inventée.

**Independent Test**: appeler `MediasApi.sansDescriptionFr` sur une photo sans description (signalée), renseigner `altFr` par `PATCH` (plus signalée) ; afficher la version arabe : repère de description absente.

### Tests (à écrire d'abord)

- [X] T038 [P] [US2] Test d'intégration `test/medias/DescriptionMediasTests.java` : `sansDescriptionFrSignaleLesMediasSansDescription` (vide, espaces seuls, renseigné), `unePublicationNeDependQueDeLaDescriptionFrancaise`, `imagePubliqueRendLaDescriptionDeLaLangue` (FR et AR), `imagePubliqueArabeSansDescriptionPorteLeRepere` (`alt` vide, `altAbsente = true`), `uneDescriptionDePlusDeTroisCentsCaracteresEstRefusee` (422, `erreurs[0].champ = altFr`), `deuxModificationsConcurrentesDonnentUn409` (`modifiePar`, `modifieLe`), `PATCH` sans session → 401, `lEditeurPeutDecrire`, `lesDescriptionsSontInscritesAuJournal` (`media.decrit`)
- [X] T039 [P] [US2] Test Vitest `ui/media-picker/descriptions.spec.ts` : deux champs « Description (français) » et « Description (arabe) » avec libellés visibles et liés (`for`/`id`) ; indicateur « Description manquante » tant que le français est vide ; l'arabe vide n'affiche qu'une information, pas une erreur ; enregistrement par `PATCH` à la sortie du champ avec la `version` du média
- [X] T040 [P] [US2] Test Vitest `ui/image/image-alt.spec.ts` : avec `altAbsente`, `cjd-image` affiche le texte reçu par l'entrée `libelleDescriptionAbsente` (le composant ne contient aucun texte en dur) sans inventer de description ; sur erreur de chargement de l'image, le bloc de repli au même ratio apparaît (cas limite « lien d'un média supprimé ») ; l'attribut `alt` est la description de la langue affichée

### Implémentation

- [X] T041 [US2] Ajouter à `MediasService` la modification des descriptions : `PATCH /api/admin/medias/{id}` avec `altFr` / `altAr` (chaîne de **300 caractères au plus**, vide normalisé en `null`, espaces rognés), `version` obligatoire (verrou optimiste → 409 avec `modifiePar` et `modifieLe`), `updated_by` / `updated_at` mis à jour ; DTO `ModificationMedia` ; publier `ActiviteEffectuee` `media.decrit` ; le contrôleur (T030) gagne la méthode `PATCH`
- [X] T042 [US2] Implémenter `MediasApi.sansDescriptionFr(Collection<UUID>)` (R-11) : renvoie les identifiants dont `alt_fr` est vide ; compléter `MediasApi.image(UUID, Langue)` : `alt` = description de la langue, `altAbsente = true` quand elle est vide
- [X] T043 [US2] Ajouter au `cjd-media-picker` les deux champs de description (T039) et l'état « Description manquante » ; les messages d'interface restent en français (backoffice) ; ajouter à `cjd-image` l'affichage du repère de description absente (T040, texte reçu par l'entrée `libelleDescriptionAbsente`)
- [X] T044 [P] [US2] Ajouter la clé `image.descriptionAbsente` dans `site-web/i18n/fr.json` **et** `site-web/i18n/ar.json` — c'est le site qui la traduit et la passe à `cjd-image` par `libelleDescriptionAbsente` (même clé, texte français et arabe ; si une traduction arabe n'est pas validée, la marquer `[À CONFIRMER]`, ne pas inventer)
- [X] T045 [US2] Compléter `web/e2e/medias.spec.ts` : parcours « envoyer une photo puis renseigner les descriptions FR et AR » **chronométré à moins de 2 minutes** en émulation 390 px (SC-003) ; faire passer T038 à T040 ; `./mvnw verify` et `npm run build && npm test` verts

**Checkpoint**: US1 + US2 : toute photo peut être décrite en deux langues et la règle de publication est disponible pour les specs de contenu.

---

## Phase 5: User Story 3 — Recadrer (Priority: P2)

**Goal**: un membre du bureau choisit la zone visible au format imposé par l'emplacement ; l'original n'est jamais altéré ; de nouveaux fichiers sont servis sous de nouveaux noms.

**Independent Test**: recadrer une photo `ACTION` sur une zone 3:2, vérifier les nouveaux noms `-r2-`, l'original inchangé (même empreinte), puis rouvrir le recadrage (zone restituée).

### Tests (à écrire d'abord)

- [X] T046 [P] [US3] Test d'intégration `test/medias/RecadrageMediasTests.java` : `lesRatiosImposesParEmplacementSontRespectes` (3:2 pour `ACTION`, 1:1 pour `PORTRAIT` ; 422 avec `erreurs[0].champ = recadrage` sinon), `unRecadrageProduitUneNouvelleRevisionEtLaisseLOriginalIntact` (empreinte SHA-256 de l'original avant/après identique, révision 2, noms `-r2-`, anciens fichiers `-r1-` supprimés après validation), `unRecadrageChangeLeNomDesFichiers` (FR-007), `unRecadrageHorsImageOuTropPetitEstRefuse`, `rendreLeRecadrageNulRetabliLeCentrage`, `lesVersionsSontRegenereesDepuisLOriginal` (pas depuis les anciennes versions), `unSvgNePeutPasEtreRecadre` (422, ajouté une fois US4 faite), journal `media.recadre`, 401 sans session
- [X] T047 [P] [US3] Test Vitest `ui/media-recadrage/media-recadrage.spec.ts` : le cadre garde le ratio imposé (3:2 puis 1:1) ; déplacement au pointeur ; **déplacement au clavier** par les flèches (pas de 1 %, Maj = 10 %) ; curseur de zoom `<input type="range">` avec libellé ; le résultat est en pixels de l'original (conversion depuis l'aperçu 960) ; « Annuler » ne modifie rien ; la zone enregistrée est restituée à la réouverture ; test axe-core sans violation

### Implémentation

- [X] T048 [US3] Ajouter à `MediasService` le recadrage par `PATCH` (`recadrage` : `{x, y, l, h}` ou `null`) : validation par `Recadrage.valider` (T011), nouvelle révision (+1), régénération des versions **depuis l'original** (T028) sous de nouveaux noms, mise à jour de la ligne, puis suppression des anciennes versions **après validation de la transaction** (un échec de suppression est journalisé et repris par le nettoyage nocturne, US5) ; publier `ActiviteEffectuee` `media.recadre` ; `Media.recadrage` nul = recadrage centré par défaut
- [X] T049 [US3] Créer le composant `cjd-media-recadrage` (`ui/media-recadrage/media-recadrage.ts|html`, R-12) : fenêtre (CDK `Dialog`, focus piégé, Échap pour fermer) montrant la photo entière servie par `GET /api/admin/medias/{id}/apercu` (champ `apercuComplet`, R-14), cadre à ratio fixe (entrée `ratio`), déplacement par Pointer Events, curseur de zoom, flèches du clavier, boutons « Enregistrer » et « Annuler » ≥ 44 px ; propriétés logiques (`inset-inline-*`), aucune dépendance ; renvoie `{x, y, l, h}` en pixels de l'original
- [X] T050 [US3] Brancher dans `cjd-media-picker` le bouton « Recadrer » (ouvre `cjd-media-recadrage`, envoie le `PATCH` avec la `version`, met l'aperçu à jour) ; un SVG n'affiche pas ce bouton
- [X] T051 [US3] Faire passer T046 et T047 ; `./mvnw verify` et `npm run build && npm test` verts

**Checkpoint**: US1 à US3 : une photo est envoyée, décrite et recadrée de façon rejouable.

---

## Phase 6: User Story 4 — Ajouter un logo en image vectorielle (Priority: P2)

**Goal**: le logo du club ou d'un partenaire est accepté au format SVG, nettoyé de tout code actif, servi sans risque.

**Independent Test**: envoyer un SVG contenant `<script>` et `onload` à l'emplacement `LOGO_PARTENAIRE` : accepté, et le fichier servi n'en contient plus ; le même SVG à `ACTION` est refusé.

### Tests (à écrire d'abord)

- [X] T052 [P] [US4] Test unitaire `test/medias/infra/AssainisseurSvgTests.java` avec le jeu de fichiers piégés de `FabriqueImages` (T015) : `aucunSvgServiNeContientDeCodeActif` (SC-005) — `script`, attribut `on*`, `foreignObject`, `href`/`xlink:href` ne commençant pas par `#`, valeurs contenant `javascript:` ou `data:`, `style` contenant `url(` ou `@import`, entité externe (XXE) et « billion laughs » refusées sans résolution réseau ni fichier lu ; un SVG légitime (formes, dégradés, `<use href="#id">`) ressort visuellement identique ; SVG assaini de plus de 500 Ko → 422 ; document qui n'a pas `svg` pour racine → 422 « Ce SVG contient des éléments non autorisés. »
- [X] T053 [P] [US4] Test d'intégration `test/medias/SvgMediasTests.java` : `unSvgEstAccepteSurUnLogo` (`LOGO_CLUB`, `LOGO_PARTENAIRE` → 201, une seule variante `svg`, pas d'original `prive/`, `type_mime = image/svg+xml`), `unSvgSurUnePhotoDeContenuEstRefuse` (`ACCROCHE`, `ACTION`, `ACTUALITE`, `PORTRAIT` → 422 « Le format SVG est réservé aux logos. »), `unSvgNePeutPasEtreRecadre` (PATCH recadrage → 422, descriptions permises), `lesDescriptionsDUnSvgFonctionnent`

### Implémentation

- [X] T054 [US4] Créer `site/medias/infra/AssainisseurSvg.java` (R-07, **aucune dépendance**) : analyseur XML du JDK configuré contre les DTD et entités externes (`disallow-doctype-decl`, `FEATURE_SECURE_PROCESSING`, pas de résolveur d'entités) ; reconstruction d'un document ne contenant que la liste blanche d'éléments (`svg`, `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `defs`, `linearGradient`, `radialGradient`, `stop`, `clipPath`, `mask`, `title`, `desc`, `use` interne) et d'attributs de présentation ; suppression de tout ce qui figure dans T052 ; plafond de 500 Ko ; renvoie le SVG réécrit, jamais le fichier d'origine
- [X] T055 [US4] Brancher le SVG dans `ControleFichier` (T027) et `MediasService.envoyer` (T029) : racine `svg` obligatoire, refus hors `Emplacement.accepteSvg()`, enregistrement du SVG assaini sous `{aaaa}/{mm}/{uuid}-r1.svg` (type `image/svg+xml`), `cle_original` nulle, dimensions lues dans `viewBox`/`width`/`height` (0 si absentes) ; `MediasApi.image` renvoie `src` seul pour un SVG ; le `PATCH` refuse le recadrage d'un SVG
- [X] T056 [P] [US4] Mettre à jour `infra/Caddyfile` : dans `handle /media/*`, ajouter pour les fichiers `*.svg` l'en-tête `Content-Security-Policy "sandbox; default-src 'none'; style-src 'unsafe-inline'"` (défense en profondeur, R-07)
- [X] T057 [US4] Faire accepter le SVG au `cjd-media-picker` pour les seuls emplacements `LOGO_*` (attribut `accept` et message « Le format SVG est réservé aux logos. » sinon) ; l'aperçu d'un SVG est affiché par `<img>` ; test Vitest complété dans `media-picker.spec.ts`
- [X] T058 [US4] Faire passer T052 et T053 ; `./mvnw verify` et `npm run build && npm test` verts

**Checkpoint**: US1 à US4 : les logos vectoriels sont acceptés et sûrs.

---

## Phase 7: User Story 5 — Retirer un média inutile (Priority: P3)

**Goal**: on supprime un média libre ; on ne casse jamais un contenu ; les médias oubliés disparaissent seuls au bout de 30 jours.

**Independent Test**: supprimer un média libre (204 puis 404 à son adresse) ; avec un fournisseur d'usage factice, supprimer un média utilisé (409 + liste) ; avancer l'horloge de 31 jours et vérifier le nettoyage.

### Tests (à écrire d'abord)

- [X] T059 [P] [US5] Test d'intégration `test/medias/SuppressionMediasTests.java` (avec un `FournisseurUsageMedias` factice déclaré en configuration de test) : `unMediaUtiliseNePeutPasEtreSupprime` (409, corps `ProblemeMediaUtilise` listant `type`, `contenuId`, `libelle`), `supprimerUnMediaLibereEffaceFichiersEtLigne` (204, original, toutes les versions et la ligne disparus), `lAdressePubliqueNeRepondPlusApresSuppression` (fichiers absents du volume), `lApiPubliqueNeRenvoieJamaisUneImageSupprimee` (SC-006), `DELETE` sans session → 401, `lEditeurPeutSupprimer`, journal `media.supprime`, média inconnu → 404
- [X] T060 [P] [US5] Test d'intégration `test/medias/NettoyageMediasTests.java` avec `Clock` injectée : `unMediaInutiliseDepuis30JoursEstSupprime` (premier passage pose `inutilise_depuis`, un passage 30 jours plus tard supprime), `unMediaReutiliseAvantLEcheanceEstConserve` (réutilisé à J+10 : `inutilise_depuis` remis à nul, conservé), `unMediaUtiliseNEstJamaisSupprime`, `unMediaTouteJusteEnvoyeSurvitAuPremierPassage`, `unEchecDeSuppressionDeFichierEstRepris` (fichier verrouillé, réessayé la nuit suivante), `lesFichiersOrphelinsSontBalayes` (clé `prive/…` ou `{aaaa}/{mm}/…` sans ligne en base), `leBalayageNeToucheJamaisAuLogoDesParametres` (un fichier `logo/<uuid>.png` écrit par la SPEC 002 survit au nettoyage), journal `media.nettoye` avec acteur nul
- [X] T061 [P] [US5] Test Vitest `ui/media-picker/suppression.spec.ts` : bouton « Supprimer la photo » ≥ 44 px ; confirmation ; sur 409, message « Cette photo est encore utilisée par : … » avec la liste, la photo reste ; sur 204, le picker se vide

### Implémentation

- [X] T062 [US5] Définir dans `site/medias/api/` le contrat d'usage (R-10) : `FournisseurUsageMedias` (`List<UsageMedia> usagesDe(UUID mediaId)`) et `UsageMedia` (`record type, contenuId, libelle`) ; documenter dans la Javadoc que **chaque module de contenu (SPEC 004, 006, 007, 010 ; `parametres` à la reprise du logo) doit en fournir un bean** et qu'un brouillon qui référence un média compte comme usage
- [X] T063 [US5] Ajouter `MediasService.supprimer(id, acteur)` et `DELETE /api/admin/medias/{id}` : collecte des usages auprès de tous les `FournisseurUsageMedias` ; au moins un usage → `ErreurApi.mediaUtilise` (409) ; sinon suppression de la ligne puis, **après validation de la transaction**, de l'original, de l'aperçu complet (`ClesStockage.apercu`, R-14) et des versions via `StockageMedias` (un échec de fichier est journalisé et repris par T064) ; publier `ActiviteEffectuee` `media.supprime`
- [X] T064 [US5] Créer `site/medias/domaine/NettoyageMedias.java` (`@Scheduled` à 03:30 `Africa/Nouakchott`, `Clock` injectée) : pour chaque média — au moins un usage ⇒ `inutilise_depuis = null` ; aucun usage et `inutilise_depuis` nul ⇒ le poser à maintenant ; aucun usage et `inutilise_depuis` antérieur de `cjd.medias.delai-nettoyage` (30 jours) ⇒ supprimer (même chemin que T063) ; puis balayer les fichiers orphelins **uniquement** sous les préfixes que gère ce module — `prive/` et les dossiers `{aaaa}/{mm}/` — en listant les clés par `StockageMedias.lister(prefixe)` (nouvelle méthode à ajouter à l'interface de `site/medias/api/StockageMedias.java` et à `site/medias/infra/StockageMediasFichiers.java`, qui refuse tout préfixe contenant `..` comme `enregistrer` ; compléter `test/medias/infra/StockageMediasFichiersTests.java`) ; **ne jamais toucher** aux autres clés, en particulier `logo/…` (logo des paramètres, SPEC 002) ; publier `ActiviteEffectuee` `media.nettoye` avec acteur nul (système) ; activer `@EnableScheduling` si absent ; **ShedLock n'est pas ajouté** (une seule instance, R-10)
- [X] T065 [US5] Ajouter au `cjd-media-picker` le bouton « Supprimer la photo » et l'affichage de la liste des usages sur 409 (T061)
- [X] T066 [US5] Faire passer T059 à T061 ; `./mvnw verify` et `npm run build && npm test` verts

**Checkpoint**: les cinq stories sont livrées.

---

## Phase 8: Polish & transversal

**Purpose**: contrôles de constitution, infrastructure, revues

- [X] T067 [P] **Demander l'accord de l'utilisateur** pour relever `deploy.resources.limits.memory` de `infra/compose.yml` de 768 Mo à 1 Go (décodage de 40 Mpx, plan.md) ; ne modifier le fichier qu'avec cet accord
- [X] T068 [P] Test d'accessibilité `ui/media-picker/a11y.spec.ts` : axe-core sans violation sur le picker (états vide, envoi, aperçu, erreur, description manquante) ; navigation entière au clavier ; contrastes des jetons ; `prefers-reduced-motion`
- [X] T069 [P] Vérifier la règle « propriétés CSS physiques interdites » et « aucun texte en dur dans `site` » sur `ui/media-picker/`, `ui/media-recadrage/`, `ui/image/` (recherche de `left`, `right`, `ml-`, `mr-`, `pl-`, `pr-`, `text-left`, `text-right`) ; vérifier que le poids ajouté à la page d'accueil par `cjd-image` reste très inférieur à 20 ko (`npm run build`, comparer les tailles)
- [X] T070 Régénérer les types TypeScript depuis l'OpenAPI exporté (`api/target/openapi.json`) et vérifier qu'ils correspondent à `contracts/medias-api.yaml` ; corriger tout écart entre le contrat et les contrôleurs
- [X] T071 [P] Ajouter à `test/ModulesTests.java` (ou créer `test/ModulesMediasTests.java`) la vérification que `medias` ne dépend que de `commun` et `auth`, et qu'aucun module n'importe `medias.domaine`/`medias.infra`
- [X] T072 Contrôles de bout en bout de `quickstart.md` (parcours manuel 1 à 12) sur un environnement avec Caddy : `/media/prive/…` répond 404, en-têtes de cache d'un an, en-tête `Content-Security-Policy` sur un `.svg` ; FR-015 : le service `backup` n'existe pas encore (`infra/compose.yml` : « ajouté par la SPEC 012 ») — inscrire dans l'entrée de la SPEC 012 (`docs/specs-input/012-*/`) que l'archive doit couvrir **tout** le volume `media`, donc `prive/`, et ne vérifier la sauvegarde qu'une fois la SPEC 012 livrée (lecture seule, aucune commande sur le serveur) ; noter le résultat dans `specs/003-gestion-medias/quickstart.md` (section « Résultats »)
- [X] T073 Mettre à jour `docs/` si nécessaire : ajouter une ligne « Médias » dans le guide d'exploitation (volume `media`, dossier `prive/`, nettoyage nocturne 03:30, taille à surveiller) ; préciser dans les hypothèses de `specs/002-parametres-site/spec.md` que le logo des paramètres sera branché sur le picker lors d'une reprise
- [X] T074 Lancer `./mvnw verify` et `cd web && npm run build && npm test` ; corriger jusqu'au vert
- [X] T075 Lancer les sous-agents `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff de la branche (CLAUDE.md « Revue avant fusion ») ; consigner les constats dans `specs/003-gestion-medias/checklists/revues.md` et corriger les bloquants

---

## Dependencies & Execution Order

### Phases

- **Setup (Phase 1)** : T001 (accord) conditionne T005 ; T002 à T004 et T006 sans dépendance
- **Foundational (Phase 2)** : dépend de la Setup ; **bloque** toutes les stories
- **US1 (P1)** : dépend de la Phase 2 ; c'est le MVP
- **US2 (P1)** : dépend de US1 (`MediasService`, contrôleur, picker, `cjd-image`)
- **US3 (P2)** : dépend de US1 (traitement) et du `PATCH` introduit en US2 (T041) ; indépendant de US4 et US5
- **US4 (P2)** : dépend de US1 (contrôle, service) **et de US2** (le `PATCH` de T041, utilisé par T053 et T055 pour les descriptions d'un SVG et le refus de son recadrage) ; indépendante de US3 et US5 (le test de non-recadrage T046 s'active une fois US4 faite)
- **US5 (P3)** : dépend de US1 (service, suppression de fichiers) ; indépendante de US2 à US4
- **Polish** : après les stories voulues ; T067 peut être demandé dès le début

### Dans chaque story

Tests d'abord (ils échouent) → domaine / infra → service → contrôleur → front → vérification (`verify`, `build`, `test`).

### Fichiers partagés (éviter les conflits en parallèle)

`MediasService.java` (US1, US2, US3, US4, US5), `MediasAdminController.java` (US1, US2, US5), `media-picker.ts|html` (US1, US2, US3, US4, US5), `ControleFichier.java` (US1, US4), `infra/Caddyfile` (US1, US4) : les tâches qui les touchent s'enchaînent, elles ne se parallélisent pas.

## Parallel Examples

```text
Phase 2 : T008, T010, T011, T012, T014, T015, T017, T019, T020 en parallèle (fichiers distincts)
US1 tests : T021, T022, T023, T024, T025, T026 en parallèle ; puis T027 → T028 → T029 → T030 ;
            T031, T034, T035 en parallèle après T030 ; T032 → T033 pour le picker
US2 tests : T038, T039, T040 en parallèle
US4 : T052, T053 en parallèle ; T056 (Caddy) en parallèle de T054
US5 tests : T059, T060, T061 en parallèle
```

## Implementation Strategy

1. **MVP = Phases 1, 2 et 3 (US1)** : envoi sûr, déclinaison, aperçu, affichage — les specs de contenu peuvent déjà s'appuyer sur `MediasApi.image` et `cjd-image`.
2. Ajouter **US2** (descriptions, règle de publication) avant que la première spec de contenu (004) n'implémente « Publier ».
3. Puis **US3** (recadrage) et **US4** (SVG) dans l'ordre de besoin des specs de contenu (portraits et logos : SPEC 007).
4. **US5** avant la mise en production : sans elle, le volume ne se nettoie pas.
5. Livrer par incrément ; `./mvnw verify` et `npm run build && npm test` verts à chaque fin de phase, commits `feat(003): …`.
