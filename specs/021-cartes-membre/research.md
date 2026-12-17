# Research — SPEC 021 Cartes de membre vérifiables

Refait le 2026-12-17 d'après la spec v1.4. Chaque décision : choix, raison, alternatives.

## R-01 — Production du PDF et de l'image

- **Décision** : dessiner recto et verso en Java2D (`BufferedImage`, `TextLayout`) à 600 dpi ; exporter le PNG avec ImageIO ; assembler les PDF (carte seule, planche A4) avec Apache PDFBox en y plaçant les images.
- **Raison** : Java2D met en forme et ordonne le texte arabe (HarfBuzz intégré au JDK) sans bibliothèque de plus ; un seul rendu sert au PDF et au PNG (même maquette `Carte-Membre`, FR-007) ; PDFBox est Apache-2.0. À 600 dpi, l'impression d'une carte de 85,6 mm reste nette et le QR garde des modules de plus de 0,5 mm.
- **Alternatives** : OpenHTMLtoPDF + Thymeleaf (cité par la v1.4, mais LGPL-2.1 donc copyleft à faire valider, extension RTL qui dépend d'ICU4J, et pas déjà présent : la SPEC 015 n'a pas produit de PDF) ; PDFBox seul en vectoriel (pas de mise en forme arabe : il faudrait ICU4J et réordonner à la main).
- **Conséquence** : le texte du PDF n'est pas sélectionnable (image) ; sans effet pour une carte.

## R-02 — QR code

- **Décision** : ZXing `core`, `QRCodeWriter`, correction d'erreur M, zone de silence de 4 modules, dessiné module par module dans le rendu Java2D ; côté imprimé ≥ 18 mm (SC-002).
- **Contenu** : `{cjd.site-url}/v/{code}`, rien d'autre (FR-004).
- **Alternatives** : bibliothèque front (inutile, le rendu est côté serveur).

## R-03 — Code de vérification

- **Décision** : 60 bits de `SecureRandom` → 12 symboles de l'alphabet de Crockford `0123456789ABCDEFGHJKMNPQRSTVWXYZ` ; stocké sans tirets, affiché `XXXX-XXXX-XXXX` ; normalisation à la saisie : majuscules, suppression des tirets et espaces, `O`→`0`, `I`/`L`→`1` ; un code qui ne fait pas 12 symboles valides → même réponse que « introuvable ». Collision (index unique) : nouveau tirage, 3 essais.
- **Raison** : FR-005 ; 2^60 rend l'énumération inutile sous 20 requêtes/min/IP.

## R-04 — Validité et exercice

- **Décision** : `valid_until` = 31 août de l'année de fin de l'exercice à 23:59:59, heure de Nouakchott (UTC+0, sans heure d'été) ; exercice = `FiscalYear` (année de début, bascule au 1er septembre, glossaire) via `DueService.currentYear()` exposé par `MemberDirectory`.
- **Expiration** : calculée à la lecture (`now > valid_until`) avec l'horloge injectée (`Clock`), aucune tâche planifiée.

## R-05 — Éligibilité

- **Décision** : `MemberDirectory.eligibility(memberId)` renvoie l'exercice en cours, le statut de cotisation (`DueStatus`), et pour `PARTIAL`/`LATE` le premier mois dû et le reste dû, pour composer « Cotisation d'octobre due : 500 MRU ». Éligible : membre `ACTIVE` et statut `UP_TO_DATE` ou `EXEMPT`. `UNKNOWN_AMOUNT` (aucun barème) → non éligible avec la raison « Barème de cotisation à confirmer ».
- **Raison** : FR-002 ; réutilise le calcul de la SPEC 014/022 sans le dupliquer.

## R-06 — Photo

- **Décision** : `PUT /api/admin/members/{id}/photo` (multipart : fichier + recadrage `x,y,w,h` carré) dans `members` ; recadrage et réduction à 512 px (Thumbnailator), puis `PrivateDocuments.store("member-photos", …)` (contrôle du type par les octets, EXIF retiré, JPEG). Ancienne photo supprimée après validation de la transaction. Le front réutilise `ui-media-crop` en ratio 1:1.
- **Service public** : `GET /api/public/cards/{code}/photo` lit la photo seulement si la carte est valide, en JPEG 256 px, `Cache-Control: no-store`, sinon 404.

## R-07 — Limitation de débit et IP

- **Décision** : `VerificationLimiter` sur le modèle d'`AttemptLimiter` (Bucket4j en mémoire, table bornée, horloge injectée), 20 jetons/min par IP sur `/api/public/cards/**` ; 429 `ProblemResponse` « Réessayez dans une minute. » ; IP résolue comme les autres limiteurs (adresse distante, Caddy en frontal, `server.forward-headers-strategy`).
- **Comptage** : `UPDATE membership_card SET verification_count = verification_count + 1, last_verified_at = now()` par requête JSON réussie ; aucune IP stockée ni journalisée.

## R-08 — Révocation automatique

- **Décision** : événement `MemberBecameFormer(UUID memberId, UUID author)` dans `members.api`, publié par `MemberService` au passage `FORMER` ; `FormerMemberListener` (`@EventListener` synchrone) révoque la carte active avec `LEFT_CLUB`, auteur = l'auteur du changement, journal `card.revoked`.
- **Alternative** : `@ApplicationModuleListener` (asynchrone, après validation) : écartée, la carte doit être révoquée dans la même transaction (SC-004).

## R-09 — Polices

- **Décision** : convertir les woff2 déjà présents dans `web/projects/site/public/fonts` (Readex Pro latin et arabe 400/600/700, Bricolage Grotesque) en TTF avec fontTools, les placer dans `api/src/main/resources/fonts/cards/` avec leurs licences OFL. Repli : police logique du JDK si un fichier manque (journal d'avertissement, test qui échoue).

## R-10 — Partage WhatsApp

- **Décision** : téléphone → `navigator.share({ files: [png], text })` si `navigator.canShare` accepte le fichier ; sinon (et sur ordinateur) téléchargement du PNG puis ouverture de `https://wa.me/<numéro E.164 sans +>?text=<message>` ; sans numéro, `https://wa.me/?text=…`. Bascule « téléphone / ordinateur » selon `canShare`, pas selon la largeur.
- **Message** : textes FR et AR dans le module `cards` (`ShareMessages`), contenant le prénom et nom imprimés et le lien de vérification ; aucune donnée de cotisation.

## R-11 — Pages publiques

- **Décision** : `/v/:code` traité dans `server.ts` (302 vers `/ar/verifier/:code` si la première langue d'`Accept-Language` est l'arabe, sinon `/fr/verifier/:code`) ; en-têtes `X-Robots-Tag: noindex`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer` sur `/v/**` et `/:lang/verifier/**` ; `<meta name="robots" content="noindex">` dans la page ; pages exclues du `sitemap.xml`.
