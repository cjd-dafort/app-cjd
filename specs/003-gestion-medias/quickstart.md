# Quickstart — validation de la SPEC 003

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d         # PostgreSQL, Mailpit
cd api && ./mvnw spring-boot:run                      # applique V003__medias.sql
cd web && npm run start:admin                         # http://localhost:4300/admin/
```

Un compte Administrateur et un compte Éditeur actifs (quickstart de la SPEC 001). Les écrans de contenu (actions,
bureau…) n'existent pas encore : le picker est validé sur une **page d'essai du backoffice** réservée au développement
(`/admin/essai-medias`, retirée ou masquée en production) et par l'API.

Fichiers d'essai (jamais commités : générés par `api/src/test/.../FabriqueImages`) : photo JPEG 12 Mpx de ~6 Mo avec
EXIF GPS et orientation 6 ; PNG avec bloc `eXIf` GPS ; WebP avec bloc EXIF ; SVG propre ; SVG piégés.

## Parcours manuel

1. **Envoi** : depuis un téléphone (ou l'émulation mobile à 390 px), choisir la photo de 6 Mo à l'emplacement `ACTION`.
   La barre de progression avance, l'aperçu apparaît **dans le bon sens** (portrait redressé).
2. **Refus** : choisir un fichier de 16 Mo, puis un `.txt` renommé `.jpg` → messages « dépasse 15 Mo » et « n'est pas une
   image acceptée ».
3. **Coupure réseau** : couper le réseau (outils du navigateur) pendant l'envoi → « Réessayer » apparaît et le formulaire
   parent garde sa saisie ; rétablir et réessayer → l'envoi aboutit.
4. **Poids** : `ls -l` des fichiers sous le volume `media` : l'original est sous `prive/`, les versions 480 / 960 / 1600 en
   `.webp` et `.jpg` ; la version 960 en WebP pèse moins de 150 Ko.
5. **GPS** : `exiftool` (ou `strings`) sur tous les fichiers → aucune étiquette GPS ni marqueur EXIF.
6. **Recadrage** : cliquer « Recadrer » ; le cadre est 3:2 pour `ACTION`, 1:1 pour `PORTRAIT` ; déplacer, zoomer, puis au
   clavier (flèches). Enregistrer : les nouveaux fichiers portent `-r2-`, les `-r1-` disparaissent ; rouvrir le recadrage
   restitue la zone ; l'original sous `prive/` est inchangé (même empreinte).
7. **Descriptions** : laisser vide la description FR → le picker affiche « Description manquante » ;
   `MediasApi.sansDescriptionFr` (test) la signale. Renseigner FR seulement : publiable ; la page d'essai en arabe affiche
   le repère de description absente.
8. **SVG** : envoyer un logo SVG propre à `LOGO_PARTENAIRE` (accepté, net à toute taille) ; un SVG avec `<script>` et
   `onload` (nettoyé) ; le même SVG à `ACTION` (refusé : « réservé aux logos »).
9. **Suppression** : supprimer un média libre → disparu, son URL répond 404. Simuler un usage (fournisseur factice du
   profil `test`) puis supprimer → 409 avec la liste des contenus.
10. **Nettoyage** : avec une horloge avancée de 31 jours (test), un média sans usage est supprimé ; réutilisé à J+10, il
    reste et `inutilise_depuis` est remis à nul.
11. **Cache et originaux** (environnement avec Caddy) : `curl -I https://…/media/2026/10/….webp` → `Cache-Control: public,
    max-age=31536000, immutable` ; `curl -I https://…/media/prive/2026/10/….jpg` → **404** ; un `.svg` porte l'en-tête
    `Content-Security-Policy: sandbox; default-src 'none'…`.
12. **Sans session** : `curl -X POST localhost:8080/api/admin/medias` → 401.

## Correspondance scénarios → tests

| Scénario / exigence | Test |
|---|---|
| US1-1 envoi accepté, aperçu | `unEditeurPeutEnvoyerUnePhotoJpegPngOuWebp` (API) + Vitest du picker (progression, aperçu) |
| US1-2 refus > 15 Mo / non-image | `unFichierTropGrosOuQuiNEstPasUneImageEstRefuse`, `unFauxJpegEstRefuseParSesOctetsMagiques` |
| US1-3 coupure → Réessayer | Vitest du picker (échec simulé, formulaire parent intact) + Playwright (parcours P1) |
| US1-4 orientation redressée | `unePhotoPortraitAvecOrientationExifEstRedressee` (6 orientations) |
| US1-5 / SC-002 aucun GPS | `aucunFichierStockeNeContientDeCoordonneesGps` (JPEG, PNG, WebP ; original **et** versions) |
| US2-1 description FR manquante bloque | `sansDescriptionFrSignaleLesMediasSansDescription` |
| US2-2 / US2-3 description AR | `imagePubliqueArabeSansDescriptionPorteLeRepere`, `imagePubliqueRendLaDescriptionDeLaLangue` |
| US3-1 / US3-2 ratios | `lesRatiosImposesParEmplacementSontRespectes` (3:2 et 1:1) |
| US3-3 recadrage rejouable, original intact | `unRecadrageProduitUneNouvelleRevisionEtLaisseLOriginalIntact` |
| US3-4 recadrage par défaut | `sansRecadrageLaZoneEstCentree` |
| US4-1 SVG logo accepté | `unSvgEstAccepteSurUnLogo` |
| US4-2 / SC-005 SVG nettoyé | `aucunSvgServiNeContientDeCodeActif` (jeu de fichiers piégés) |
| US4-3 SVG refusé hors logo | `unSvgSurUnePhotoDeContenuEstRefuse` + contrainte SQL |
| US5-1 média utilisé non supprimable | `unMediaUtiliseNePeutPasEtreSupprime` (409 + liste) |
| US5-2 suppression complète | `supprimerUnMediaLibereEffaceFichiersEtLigne` |
| FR-003 largeurs, jamais d'agrandissement | `lesVersionsNExcedentJamaisLaLargeurDeLaZoneRecadree` |
| FR-007 cache d'un an, noms versionnés | `unRecadrageChangeLeNomDesFichiers` + contrôle Caddy (parcours 11) |
| FR-012 / règle 401 | `toutesLesRoutesDEnvoiRepondent401SansSession` (POST, GET), PATCH et DELETE sans session → 401 (dans `DescriptionMediasTests` et `SuppressionMediasTests`) ; `unEditeurPeutEnvoyerUnePhotoJpegPngOuWebp`, `lEditeurPeutDecrire`, `lEditeurPeutSupprimer`, `unEditeurNePeutPasEnvoyerLeLogoDuClub` (403) |
| Message de poids (C4) | `unFichierTropGrosOuQuiNEstPasUneImageEstRefuse` (« 15 Mo »), `unLogoDeTroisMoEstRefuse` (« 2 Mo ») |
| HEIC | `unHeicEstRefuseAvecUnMessageExplicite` (serveur) + Vitest `ConversionHeic` (navigateur) |
| Nettoyage : portée | `leBalayageNeToucheJamaisAuLogoDesParametres`, `lesFichiersOrphelinsSontBalayes` |
| FR-016 / Q1 nettoyage | `unMediaInutiliseDepuis30JoursEstSupprime`, `unMediaReutiliseAvantLEcheanceEstConserve` (Clock injectée) |
| FR-017 / Q2 original privé | `lOriginalEstConserveEnPriveEtJamaisExpose` (aucune URL `prive/` dans les réponses) |
| Limite d'envois | `plusDeVingtEnvoisParMinuteSontRefuses` |
| SC-001 poids mobile | `unePhotoDeCinqMoEstServieSousCentCinquanteKoSurMobile` (version 960 WebP) |
| SC-003 / SC-004 | Playwright (chronométré, émulation 390 px) ; test d'orientation ci-dessus |
| SC-006 / SC-007 | `lApiPubliqueNeRenvoieJamaisUneImageSupprimee` ; en-têtes de cache (parcours 11) |
| Accessibilité | axe-core sur picker et fenêtre de recadrage ; recadrage au clavier (Vitest) |
| Migration | `V003__medias.sql` rejouée sur base vide (Testcontainers) |

## Résultats (2026-10-09)

Exécution automatisée sur la branche `003-gestion-medias` (JDK 25.0.4, Node 24.21, Chromium de Playwright).

| Contrôle | Résultat |
|---|---|
| `./mvnw verify` (API) | **329 tests**, 0 échec (dont intégration Testcontainers PostgreSQL 18, Modulith, SVG piégés, métadonnées GPS) |
| `npm test` (front) | **175 tests** : `ui` 57 (picker, recadrage, descriptions, suppression, `cjd-image`, axe, contrat), `site` 102, `admin` 16 |
| `npm run build` | 3 projets construits sans erreur ni avertissement |
| Playwright (mobile 390 px et bureau) | **18 parcours** (dont 6 des médias : photo de plusieurs Mo, refus, coupure + « Réessayer », SC-003) ; axe-core dans le vrai navigateur, contrastes compris |
| SC-001 | `PoidsMobileTests` : version 960 px WebP et JPEG < 150 Ko pour une photo de 12 Mpx de plus de 4 Mo |
| SC-002 | `TraitementImageTests`, `EnvoiMediasTests` : aucun fichier stocké (original, aperçu, versions) ne contient d'EXIF ni de GPS, en JPEG, PNG et WebP |
| SC-003 | Playwright : envoyer et décrire une photo en ~5 s (seuil : 2 min) |
| SC-005 | `AssainisseurSvgTests`, `SvgMediasTests` : 10 SVG piégés + attaques XML, aucun code actif servi |
| Parcours 11 (Caddy) | `Caddyfile` du dépôt dans un Caddy jetable avec un faux amont : `Cache-Control: public, max-age=31536000, immutable` ; `/media/prive/*` → 404 (**15 chemins détournés**, `//`, `/./`, `..`, `%70rive`, `%2e%2e`, `PRIVE`…, aucune fuite) ; CSP stricte (`sandbox; default-src 'none'`) sur les `.svg` seulement, CSP générale et HSTS ailleurs ; envoi de 16 Mo accepté et de 18 Mo → **413** ; logo de 2 Mo accepté et de 4 Mo → **413** |
| Parcours 4 (image Docker) | `eclipse-temurin:25-jre`, linux x86-64 : la libwebp native écrit un WebP, le lecteur en Java pur le relit |
| Contrat (T070) | `ContratMediasTests` (routes et champs réels) et `media.contrat.spec.ts` (types TypeScript) comparent le contrat YAML au code |

**Non vérifié** (à faire en recette sur un vrai environnement) :
- libwebp native en **arm64** (le jar ne fournit que linux x86-64) ;
- photo réelle d'iPhone (profil Display P3, HEIC converti par Safari) ;
- sauvegarde de `prive/` (service `backup` absent tant que la SPEC 012 n'est pas livrée) ;
- un `./mvnw verify` a échoué une fois sans cause identifiée (journal non conservé) ; deux relances consécutives sont passées.
