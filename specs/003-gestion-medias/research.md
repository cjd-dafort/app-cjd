# Recherche — SPEC 003 Gestion des médias

Format : Décision · Raison · Alternatives. Les points marqués « à vérifier » sont des risques à lever par un test
exploratoire au début de l'implémentation.

## R-01 — Encodage WebP : `webp-imageio` (libwebp embarquée)

- **Décision** : lire et écrire le WebP avec `org.sejda.imageio:webp-imageio`, enregistré comme lecteur / écrivain
  `ImageIO`. Qualité WebP ≈ 75, JPEG ≈ 78 progressif (réglables dans `application.yml`, `cjd.medias.qualite-*`).
- **Raison** : FR-003 impose WebP et JPEG. TwelveMonkeys lit le WebP mais ne l'écrit pas ; il n'existe pas d'encodeur
  WebP libre en Java pur (seul JDeli, commercial). Licence Apache 2.0, bibliothèque native embarquée dans le jar.
- **Alternatives** : JDeli (payant) ; `cwebp` en sous-processus (dépendance système, contredit la spec technique §4.1) ;
  NightMonkeys (API Foreign Linker, bibliothèques à installer sur le serveur) ; JPEG seul (écarte FR-003).
- **À vérifier** : fonctionnement sur l'image `eclipse-temurin:25-jre` (glibc) en x86-64 ; **le jar ne fournit pas de
  bibliothèque arm64** (ce serait un blocage pour un VPS ARM). Sécurité : la libwebp embarquée date de 2020 ; voir « Suites
  de la revue de sécurité » : elle ne sert plus qu'à écrire.

## R-02 — HEIC : conversion en JPEG dans le navigateur

- **Décision** : le serveur n'accepte que JPEG, PNG, WebP (+ SVG). Le HEIC est converti **avant envoi** par
  `cjd-media-picker` : sur iPhone / iPad, le sélecteur de fichiers livre déjà du JPEG quand `accept` n'annonce pas le
  HEIC ; sinon (Safari sur Mac, fichier HEIC glissé) la photo est décodée avec `createImageBitmap` puis exportée en JPEG
  (qualité 0,92) par un canevas. Si le navigateur ne sait pas décoder le HEIC (Chrome / Firefox sur ordinateur) : message
  « Ce navigateur ne peut pas lire les photos HEIC. Envoyez la photo depuis le téléphone, ou convertissez-la en JPEG. ».
  Un HEIC qui arrive quand même au serveur est refusé avec 415 et ce même message.
- **Raison** : aucune bibliothèque Java sûre et gratuite pour décoder le HEIC (TwelveMonkeys n'en a pas de stable ;
  NightMonkeys exige des bibliothèques natives de plus ; JDeli est payant). Les photos HEIC viennent presque toutes
  d'iPhone, où la conversion est automatique. Le plan-input prévoyait déjà ce repli.
- **Alternatives** : décodage serveur par NightMonkeys + libheif (un second composant natif, surface d'attaque accrue) ;
  `heic2any` ou libheif en WebAssembly côté navigateur (> 500 ko, viole la règle des 20 ko).
- **Conséquence** : FR-001 (« accepter le HEIC ») est tenu **du point de vue de l'utilisateur** (il choisit sa photo
  HEIC et elle arrive) sur iPhone / iPad / Safari ; sur un navigateur de bureau sans décodeur HEIC, un message guide
  l'utilisateur. À signaler dans les hypothèses de la spec.
- **À vérifier** : orientation et profil Display P3 d'une vraie photo d'iPhone après le canevas (voir R-05).

## R-03 — Stockage et noms de fichiers

- **Décision** : via `StockageMedias` (ADR-0003). Clés :
  - versions publiques : `{aaaa}/{mm}/{uuid}-r{révision}-{largeur}.{webp|jpg}` (SVG : `{aaaa}/{mm}/{uuid}-r1.svg`) ;
  - original : `prive/{aaaa}/{mm}/{uuid}.{jpg|png}` (jamais servi).
  `{aaaa}/{mm}` = date d'envoi (fuseau `Africa/Nouakchott`). La **révision** (entier, 1 à la création, +1 à chaque
  recadrage) est la seule différence avec le chemin du plan-input : sans elle, un recadrage réécrirait un fichier déjà
  mis en cache un an (FR-007).
- **Raison** : nom différent à chaque changement de contenu = cache `immutable` sans risque. Les anciennes versions sont
  supprimées après validation de la transaction.
- **Alternatives** : `?v=` en paramètre (certains caches l'ignorent) ; hachage du contenu dans le nom (même effet, plus
  lourd à calculer, moins lisible).

## R-04 — Original privé

- **Décision** : l'original (redressé, sans métadonnées, Q2) vit sous le préfixe `prive/`. Caddy répond **404** à
  `/media/prive/*` avant le `file_server`. Un test d'intégration vérifie que l'API ne renvoie jamais une URL `prive/`.
  La sauvegarde (archive du volume `media`) l'inclut (FR-015).
- **Raison** : un seul volume, une seule interface `StockageMedias`, pas de changement de Compose ni de sauvegarde.
- **Alternatives** : second volume non servi (défense plus forte mais change l'interface, Compose et la sauvegarde) —
  à reprendre si le préfixe se révélait fragile ; une table `bytea` (contourne l'ADR-0003).
- **Risque** : une erreur de configuration Caddy exposerait les originaux (redressés et sans GPS : le dommage reste limité
  à des photos de grande taille). Contrôle ajouté dans `quickstart.md` et à la revue sécurité.
- **Format de l'original** : JPEG (qualité 95) s'il n'y a pas de transparence, PNG sinon. Le redressement exige de
  réencoder les pixels ; WebP en entrée devient JPEG / PNG pour rester lisible partout.

## R-05 — Redressement, métadonnées, profil de couleur

- **Décision** : décodage → application de l'orientation EXIF (Thumbnailator le fait à la lecture) → réencodage de
  l'original sans aucune métadonnée (EXIF, XMP, IPTC, commentaires, GPS, miniature). Les versions sont fabriquées à
  partir du même BufferedImage, donc sans métadonnées par construction. Les profils couleur larges (Display P3 des
  iPhone) sont convertis en sRGB avant d'être retirés, pour ne pas ternir les couleurs.
- **Raison** : FR-004 et SC-002 ; les encodeurs `ImageIO` n'écrivent pas de métadonnées sauf demande explicite.
- **Test SC-002** : le test fabrique, en code, des fichiers avec coordonnées GPS dans les trois conteneurs (segment
  APP1 EXIF dans un JPEG, bloc `eXIf` dans un PNG, bloc `EXIF` RIFF dans un WebP), les envoie, puis parcourt **tous**
  les fichiers stockés (original et versions) en cherchant le marqueur EXIF et les étiquettes GPS.
- **À vérifier** : la conversion en sRGB avec une photo Display P3 (spike d'une heure avant les tâches de traitement).

## R-06 — Contrôle des fichiers reçus

- **Décision** : (1) taille ≤ 15 Mo (multipart 15 Mo / 16 Mo) ; (2) type réel par **octets magiques** — JPEG
  `FF D8 FF`, PNG `89 50 4E 47…`, WebP `RIFF….WEBP`, SVG = XML dont la racine est `svg` ; le `Content-Type` et l'extension
  du client sont ignorés ; (3) avant tout décodage, lecture de l'en-tête pour connaître largeur × hauteur ; refus
  au-delà de **40 Mpx** (image « bombe ») ; (4) un seul décodage à la fois (sémaphore, attente 5 s puis 429), comme
  `TraitementLogo` de la SPEC 002 ; (5) image illisible → 422 « Ce fichier n'est pas une image lisible ».
- **Raison** : une photo de 40 Mpx occupe ≈ 160 Mo décodée, le tas fait ≈ 576 Mo ; deux décodages simultanés
  risqueraient l'`OutOfMemoryError`. Les photos de téléphone courantes font 12 à 50 Mpx ; 40 Mpx couvre l'immense
  majorité (les appareils à 48 / 50 Mpx livrent en 12 Mpx par défaut).
- **Alternatives** : plafond plus haut avec 1 Go de tas (reporté, voir limite mémoire dans le plan) ; traitement
  asynchrone avec file (complexité inutile à ce volume).

## R-07 — SVG : assainissement par liste blanche, sans dépendance

- **Décision** : `AssainisseurSvg` analyse le fichier avec l'analyseur XML du JDK **configuré pour refuser les DTD et
  entités externes** (XXE, « billion laughs »), reconstruit un document ne contenant que des éléments (`svg`, `g`, `path`,
  `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `defs`, `linearGradient`, `radialGradient`, `stop`,
  `clipPath`, `mask`, `title`, `desc`, `use` interne) et des attributs de présentation d'une liste blanche. Sont
  retirés : `script`, `foreignObject`, `style` contenant `url(` ou `@import`, tout attribut `on*`, tout `href` /
  `xlink:href` qui ne commence pas par `#`, toute valeur contenant `javascript:` ou `data:`. Taille du SVG assaini
  plafonnée à 500 Ko. Le résultat est réécrit, jamais le fichier d'origine.
- **Défense en profondeur** : Caddy ajoute `Content-Security-Policy: sandbox; default-src 'none'; style-src
  'unsafe-inline'` aux fichiers `.svg` de `/media/` : même un SVG qui échapperait au filtre ne peut ni exécuter de script ni
  charger de ressource s'il est ouvert directement.
- **Test SC-005** : jeu de fichiers piégés (script, `onload`, `foreignObject` avec HTML, `href="javascript:"`, entité
  externe, `<use href="http://…">`, `style="background:url(…)"`) ; chacun doit sortir sans le code actif ou être
  refusé (422) ; un SVG légitime (logo) doit sortir intact visuellement.
- **Raison** : OWASP Java HTML Sanitizer cible le HTML, pas le SVG ; une liste blanche est plus sûre qu'une liste noire.
- **Alternatives** : rastériser le SVG en PNG (Batik, lourd ; perd le vectoriel, contredit FR-008) ; bibliothèque
  tierce d'assainissement SVG (aucune maintenue et légère trouvée).

## R-08 — Recadrage : coordonnées dans l'original, ratio fixé par l'emplacement

- **Décision** : le recadrage est `{x, y, l, h}` en **pixels de l'original redressé** (donc indépendants de
  l'orientation de la photo d'origine). Le serveur vérifie : zone entièrement dans l'image, ratio égal à celui de
  l'emplacement (tolérance ±1 px d'arrondi), largeur ≥ 32 px. Sans recadrage enregistré : recadrage centré par défaut,
  calculé à la demande (US3-4). Chaque emplacement impose son ratio : `ACCROCHE`, `ACTION`, `ACTUALITE` → 3:2 ;
  `PORTRAIT`, `LOGO_CLUB`, `LOGO_PARTENAIRE` → 1:1. Le SVG n'est jamais recadré.
- **Hypothèse nouvelle** : la spec ne cite pas l'emplacement « actualité » ; la couverture reprend le 3:2 des actions.
  La SPEC 010 pourra le changer (ajouter une valeur d'`Emplacement` ne coûte rien).
- **Raison** : coordonnées dans l'original = rejouables à tout moment (Q2) ; ratio contrôlé côté serveur car le client
  n'est pas fiable.

## R-09 — Versions : largeurs, formats, jamais d'agrandissement

- **Décision** : pour une zone recadrée de largeur *L*, on produit les largeurs de {480, 960, 1600} inférieures ou
  égales à *L* ; si *L* < 480, une seule version à la largeur *L*. Deux formats (WebP, JPEG) pour chaque largeur. Une
  ligne `variantes` (jsonb) décrit chaque fichier : largeur, hauteur, format, clé, poids. `MediasApi.image(id, langue)`
  renvoie l'image publique : `src` de repli (JPEG médian), `srcsetWebp`, `srcsetJpeg`, `largeur`, `hauteur`, `alt`.
- **Raison** : FR-003, edge case « jamais agrandie » ; le `<picture>` laisse le navigateur choisir (WebP d'abord).
- **SC-001** : photo de 5 Mo → à 390 px de large (écran ×2 → 780 px utiles ⇒ version 960) en WebP ≈ 60 à 100 Ko, JPEG
  ≈ 120 à 140 Ko : sous 150 Ko. Mesuré par un test sur une photo synthétique **réaliste** de 12 Mpx (dégradés et textures : le bruit blanc, qui ne se
  compresse pas, donnerait un cas irréaliste) ; le seuil de 150 Ko s'applique d'abord au WebP, puis au JPEG de repli ;
  s'il est dépassé on baisse la qualité, pas le seuil.

## R-10 — Qui utilise un média : fournisseurs d'usage (modèle « tirer »)

- **Décision** : `medias.api` définit `FournisseurUsageMedias { List<UsageMedia> usagesDe(UUID mediaId); }` où
  `UsageMedia(type, contenuId, libelle)`. Chaque module de contenu (SPEC 004, 006, 007, 010 ; plus `parametres` à la
  reprise du logo) en fournit un bean ; `medias` les collecte (`List<FournisseurUsageMedias>`) sans connaître les contenus.
  - **Suppression** (US5) : si un fournisseur renvoie au moins un usage → 409 avec la liste ; sinon suppression
    immédiate (original, versions, ligne).
  - **Nettoyage** (Q1, FR-016) : tâche `@Scheduled` à 03:30 chaque nuit. Pour chaque média : au moins un usage ⇒
    `inutilise_depuis = null` (annule le délai) ; aucun usage et `inutilise_depuis` nul ⇒ on le pose à maintenant ;
    aucun usage et `inutilise_depuis` ≥ 30 jours ⇒ suppression. Le délai de 30 jours est un réglage
    (`cjd.medias.delai-nettoyage`), testé avec une `Clock` injectée.
- **Raison** : Modulith interdit à `medias` de dépendre des contenus (ils dépendent de lui) ; un modèle « tirer » ne
  demande aucun suivi de références à chaque enregistrement, donc aucune dérive possible entre le contenu et le média.
  Un brouillon qui référence un média compte comme usage (fournisseur à écrire en conséquence). Un média tout juste
  envoyé et pas encore rattaché (formulaire ouvert) est protégé par le délai de grâce.
- **Alternatives** : table de références tenue à jour par chaque module (risque d'oubli, deux sources de vérité) ;
  événements `MediaUtilise` / `MediaLibere` (même risque).
- **Ordre des suppressions** : lignes supprimées en base d'abord, fichiers après validation de la transaction ; un
  échec de suppression de fichier est journalisé et repris la nuit suivante (fichiers orphelins balayés par le même
  passage, **uniquement** sous `prive/` et `{aaaa}/{mm}/` grâce à `StockageMedias.lister(prefixe)` ; jamais `logo/…`,
  qui appartient à la SPEC 002).
- **ShedLock** : non ajouté (une seule instance d'API en V1, ADR-0003) ; à ajouter avec le second pod en V2.
- **Journal** : suppressions automatiques inscrites avec l'acteur « système » (identifiant nul).

## R-11 — Blocage de publication sans description FR (FR-009)

- **Décision** : `MediasApi.sansDescriptionFr(Collection<UUID>)` renvoie, parmi les médias donnés, ceux dont `alt_fr` est
  vide (tous les emplacements, logos compris). Chaque module de contenu l'appelle dans son « Publier » et renvoie une
  erreur 422 par champ (`erreurs[]`). Le picker affiche l'état « Description manquante » et ne bloque pas
  l'enregistrement du brouillon.
- **Description arabe** : jamais bloquante. `MediasApi.image(id, AR)` renvoie `alt` vide et `altAbsent = true` ; `cjd-image`
  affiche alors le repère `image.descriptionAbsente` à côté de l'image (principe V), sans inventer de texte.
- **Raison** : la règle appartient au module `medias` (une seule source) ; l'appel se trouve dans les specs qui
  publient, qui n'existent pas encore (voir « Périmètre »).

## R-12 — Envoi côté navigateur : progression, reprise, recadrage

- **Décision** : envoi par `HttpClient` avec `reportProgress: true` (barre `role="progressbar"`, annoncée aux lecteurs
  d'écran). L'état du formulaire parent n'est jamais touché par le picker : en cas d'échec réseau, le fichier reste en
  mémoire et le bouton « Réessayer » rejoue l'envoi (US1-3). Recadrage : composant `cjd-media-recadrage` maison — cadre à
  ratio fixe sur l'aperçu, déplacement au doigt / souris (Pointer Events), zoom par curseur `<input type="range">`,
  flèches du clavier (pas de 1 % ; Maj = 10 %) ; ne renvoie que `{x, y, l, h}` en pixels de l'original.
  L'aperçu est la version 960 px de l'original, le calcul se fait en proportions puis se convertit.
- **Raison** : mobile d'abord et WCAG 2.2 (mouvement de glissement : alternative au clavier, critère 2.5.7) ; une
  bibliothèque de recadrage pèse > 20 ko (règle du `web/CLAUDE.md`).
- **Alternatives** : Cropper.js (≈ 40 ko, API impérative peu adaptée aux signals) ; recadrage seulement côté serveur
  sans interface (contredit US3).

## R-14 — Aperçu complet privé pour le recadrage

- **Constat** (à l'implémentation de T029) : l'écran de recadrage doit montrer la photo **entière**, or les versions publiques
  sont déjà recadrées et l'original est privé (R-04). R-12 supposait « la version 960 px de l'original » sans dire où elle vit.
- **Décision** : à l'envoi, on fabrique aussi un aperçu de la photo entière (JPEG, 960 px au plus, jamais agrandi) stocké
  sous `prive/{aaaa}/{mm}/{uuid}-apercu.jpg` et servi par `GET /api/admin/medias/{id}/apercu` (session obligatoire,
  `Cache-Control: private`). Il ne change jamais (le recadrage ne le touche pas) : pas de numéro de révision.
- **Raison** : une zone écartée du recadrage (un visage, un détail) ne doit pas devenir publique par un lien devinable ;
  l'aperçu public ne ferait que contredire le recadrage.
- **Alternatives** : aperçu public non recadré (fuite de la zone écartée) ; relire l'original privé à chaque recadrage
  (jusqu'à 15 Mo sur un téléphone : contraire au principe « sobre en données »).

## R-13 — Limites, débit, sécurité des routes

- **Décision** : routes `/api/admin/medias/**` sous session + CSRF (hérités de SPEC 001), accessibles aux rôles
  Administrateur et Éditeur (FR-012, constitution : Éditeur gère les contenus), sauf l'emplacement `LOGO_CLUB` réservé à
  l'Administrateur (403 « Accès réservé aux administrateurs », contrôlé dans `MediasService` car l'emplacement vient du corps). Limitation de débit des envois par
  utilisateur avec Bucket4j : 20 envois par minute, 429 au-delà. Messages d'erreur en français (`ProblemDetail`).
  Le nom d'origine du fichier est stocké pour affichage mais **jamais utilisé comme nom de fichier ni de chemin**.
  Le nom d'origine est assaini à l'enregistrement (caractères de contrôle retirés, 255 caractères max).
- **Corps d'un envoi refusé** : Tomcat vide les envois refusés jusqu'à 20 Mo (`server.tomcat.max-swallow-size`), sinon
  il coupe la connexion et le client ne lit jamais le 413. À limiter aussi côté Caddy (`request_body { max_size }` sur
  `/api/admin/medias`, tâche T036) pour qu'un corps énorme n'atteigne pas l'API.
- **Concurrence** : `@Version` sur `media` ; 409 si deux personnes recadrent en même temps.

## Résultat du spike T005 (2026-10-09)

Test conservé comme garde-fou : `api/src/test/java/mr/cjd/site/medias/infra/BibliothequesImagesTests.java`.

- **(a) WebP** : `webp-imageio` 0.1.6 s'enregistre dans `ImageIO` (type `image/webp`), écrit et relit un WebP sur JDK 25.0.4
  (Linux x86-64, glibc) ; une image dégradée de 480 × 320 px fait 1,6 Ko. Non vérifié dans l'image Docker
  `eclipse-temurin:25-jre` ni en arm64 : à contrôler lors de la première construction de l'image (parcours 4 du quickstart).
- **(b) Orientation** : Thumbnailator 0.4.21 redresse les 8 orientations EXIF (largeur et hauteur échangées pour 5 à 8).
- **(c) Profil de couleur** : le JDK n'a pas de profil Display P3. Seule la chaîne `ColorConvertOp` vers sRGB est vérifiée
  (avec le profil linéaire du JDK). **Reste à contrôler à la main** avec une vraie photo d'iPhone (écart accepté tant que
  ce n'est pas fait ; voir R-05).
- Versions figées dans `api/pom.xml` : Thumbnailator 0.4.21, TwelveMonkeys `imageio-jpeg` 3.15.3, `webp-imageio` 0.1.6.

## Maquettes relues pour le picker (T006, principe X)

Source : `docs/design/ecrans/BO-Mobile-Action.jpg` et `BO-Mobile-Bureau.jpg` (écrans à 390 px).

- **Bloc photo** : libellé « Photo » au-dessus ; image au ratio 3:2 aux coins arrondis, pleine largeur ; deux boutons en
  pilules bleu nuit translucides posés en bas à gauche de l'image : « Changer » (icône appareil photo) et « Recadrer ».
- **Légende sous l'image** : « Compressée automatiquement (≈ 180 Ko). Commune aux deux langues. » ⇒ le picker affiche le
  **poids réel** de la version servie sur mobile (960 px) à la place de « ≈ 180 Ko », et la photo reste unique pour les deux langues
  (seules les descriptions diffèrent).
- **Portraits** : vignettes rondes (1:1) dans la liste du bureau ; le picker de portrait garde le cadre carré, c'est l'affichage
  de la liste qui arrondit.
- **Lacune de la maquette** : aucun champ de description (texte alternatif) n'y figure. Les deux champs « Description de la photo
  (français) » / « (arabe) » sont donc ajoutés **sous la légende**, avec le style des autres champs (libellé au-dessus, bordure
  arrondie, compteur « n / 300 »). À faire valider par le bureau à la livraison (principe X).
- **Boutons** : zones ≥ 44 px ; « Supprimer la photo » en texte rouge souligné par une icône corbeille, comme « Supprimer l'action ».

## Suites de la revue de sécurité (2026-10-09)

Constats de `revue-securite` et réponse apportée dans le code :

- **B1 — décodeur WebP natif de 2020 (CVE-2023-4863)** : le jar `webp-imageio` 0.1.6 embarque une libwebp antérieure au
  correctif de septembre 2023. **Corrigé** : `LecteursSurs` désenregistre son *lecteur* au chargement de `ControleFichier`
  et de `TraitementImage` ; tout WebP reçu est lu par `imageio-webp` de TwelveMonkeys (Java pur, même version que
  `imageio-jpeg`). La bibliothèque native ne reste que comme *écrivain*, sur des pixels déjà décodés. Test :
  `LecteursSursTests`. **Dépendance ajoutée** : `com.twelvemonkeys.imageio:imageio-webp` (R-01 mis à jour dans les faits).
- **I1 — logo du club modifiable par un éditeur** : `modifier` et `supprimer` exigent maintenant le rôle ADMIN pour
  `LOGO_CLUB` (test `unEditeurNePeutNiModifierNiSupprimerLeLogoDuClub`).
- **I2 — `prive/` protégé par une seule règle Caddy** : vérifié **en vrai** avec une instance Caddy jetable et 15 chemins
  détournés (`//`, `/./`, `..`, `%70rive`, `%2e%2e`, `PRIVE`, `///`, `prive%00`…) : tous répondent 404 ou 400, aucune fuite.
  Le second volume non servi reste la solution la plus forte si la règle venait à être modifiée : à reprendre en SPEC 012.
- **I3 — mémoire et concurrence** : le permis de traitement est pris **avant** la lecture du fichier (`LecteurFichier`),
  il est réentrant par fil ; un `OutOfMemoryError` devient un 503 ; le recadrage est soumis à la même limite que l'envoi.
  Plafond de 40 Mpx et limite du conteneur à 1 Go inchangés.
- **I4 — limite de corps du logo** : Caddy limite `/api/admin/parametres/logo` à 3 Mo ; Tomcat vide les envois refusés
  jusqu'à 20 Mo.
- **M1** (fonctions CSS `image-set()`, `src()`, `cross-fade()`…), **M2** (profondeur 32 et 5 000 éléments au plus, 422 et
  non 500), **M3** (caractères bidirectionnels et séparateurs retirés du nom), **M5** (filtre `prive/` insensible à la
  casse en développement) : corrigés et testés. **M4** : un 500 n'expose jamais le message (Spring Boot ne l'inclut pas) ;
  rien à changer.

## Suites de la revue de conformité (2026-10-09)

- **Orientation EXIF des PNG et WebP (FR-004, SC-004)** : Thumbnailator ne redresse que les JPEG. `OrientationExif` lit
  l'orientation dans le bloc `eXIf` (PNG) ou `EXIF` (WebP) et applique la transformation avant de supprimer les
  métadonnées. Toute donnée tronquée ou mensongère donne l'orientation normale : la photo n'est jamais refusée pour cela.
  Test : les 8 orientations en PNG et en WebP donnent le même résultat qu'en JPEG (`TraitementImageTests`).
- **Reprise après un échec de suppression de fichier** : testée (`NettoyageMediasTests.unEchecDeSuppressionDeFichierEstRepris`) :
  la ligne disparaît, les fichiers restent, le balayage de la nuit suivante les supprime.
- **Contrat vérifié automatiquement** (tant que springdoc n'est pas au socle) : `ContratMediasTests` compare le contrat YAML aux
  routes et aux réponses réelles de l'API ; `media.contrat.spec.ts` le compare aux types TypeScript (liste exhaustive
  vérifiée par le compilateur).
- **Caddy vérifié en vrai** avec le `Caddyfile` du dépôt (instance jetable, faux amont) :
  - `Cache-Control: public, max-age=31536000, immutable` sur les versions ;
  - `/media/prive/*` : 404, aucune fuite ;
  - envoi de 18 Mo → **413** (16 Mo passent), logo de 4 Mo → **413** (2 Mo passent) ;
  - **défaut trouvé et corrigé** : la CSP stricte des `.svg` (`sandbox; default-src 'none'`) n'était pas appliquée, car la CSP
    générale du snippet `securite` l'emportait. Le snippet exclut désormais les `.svg` de sa CSP (`@pasSvg not path *.svg`).
- **libwebp dans l'image `eclipse-temurin:25-jre` (x86-64)** : écriture par la bibliothèque native et lecture par le lecteur en
  Java pur fonctionnent. Le JDK signale que le chargement natif sera bloqué sans `--enable-native-access` : ajouté au
  `ENTRYPOINT` de `api/Dockerfile`. **arm64 non pris en charge** par le jar.
- **Fichier sans type MIME** (certains navigateurs Android) : accepté d'après l'extension (`.jpg`, `.jpeg`, `.png`, `.webp`) ;
  le serveur contrôle de toute façon les octets.

