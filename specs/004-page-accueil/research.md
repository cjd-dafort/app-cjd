# Research — Page d'accueil : accroche

Chaque décision : **Décision** · **Raison** · **Alternatives écartées**. Aucun point `NEEDS CLARIFICATION` ne subsiste.

## R-01 — Version publiée en colonnes, version de travail en `jsonb`

**Décision** : une table `accroche` à une seule ligne (`id = 1`, `CHECK`). La version publiée vit dans des colonnes
`*_fr` / `*_ar` ; la version de travail dans `brouillon jsonb`, `NULL` quand elle est identique à la version publiée.
« Publier » copie le brouillon dans les colonnes, met `brouillon` à `NULL` et passe le statut à `PUBLIE`, dans une seule
transaction.

**Raison** : c'est la proposition de la spec technique (§3.4, §7.3, §8) ; la lecture publique ne lit que des colonnes
simples ; le statut « Modifications non publiées » se déduit de `brouillon IS NOT NULL`. Un brouillon identique à la
version publiée est ramené à `NULL` à l'enregistrement : l'écran n'affiche alors jamais « Modifications non publiées »
à tort.

**Écartées** : deux lignes (publiée / travail) — double lecture et risque d'incohérence ; table d'historique des versions
— hors périmètre (le journal trace qui a fait quoi, pas le contenu).

## R-02 — `ContenuPubliable` minimale, brouillon typé dans la sous-classe

**Décision** : `commun` reçoit `TexteBilingue` (`@Embeddable`), `StatutPublication` et une `@MappedSuperclass`
`ContenuPubliable` qui porte `statut`, `@Version version`, `modifiePar/Le`, `publiePar/Le`. Le brouillon (`jsonb`) est
déclaré dans l'entité `Accroche` avec son type (`ContenuAccroche`, un `record`).

**Raison** : l'accroche est le premier contenu publiable ; un brouillon générique (`jsonb` non typé) fait perdre le typage
et complique la validation. Les trois éléments communs sont sûrs ; le reste se généralisera quand la SPEC 005 montrera
ce qui se répète.

**Écartées** : classe générique `ContenuPubliable<B>` (le type est effacé, Hibernate ne sait plus mapper le JSON) ;
tout mettre dans `Accroche` sans base commune (la spec technique prévoit la base partagée).

## R-03 — Concurrence : numéro de version, refus avec 409

**Décision** : `GET` renvoie `version` ; `PUT` et `POST …/publier` la renvoient. Une version différente de celle en base
→ **409** avec `modifiePar` (nom d'affichage) et `modifieLe`, message « Une autre personne a modifié l'accroche.
Rechargez la page. » La course entre deux requêtes simultanées est couverte par `@Version` (l'échec de commit donne le
même 409).

**Raison** : choix du bureau (clarification) ; contrairement aux paramètres (SPEC 002, « le dernier gagne »), un texte
d'accroche travaillé à plusieurs ne doit pas être écrasé sans bruit. Le corps de l'erreur réutilise `ErreurApi.avec(…)`.

**Écartées** : « le dernier l'emporte » ; verrou d'édition avec expiration (état supplémentaire à gérer pour 10 comptes).

## R-04 — Aperçu : jeton HMAC signé de 10 minutes, rendu par le site SSR

**Décision** : `GET /api/admin/accroche/apercu?lang=fr|ar` (ADMIN) renvoie `{ url, expireLe }`, où `url` est
`<cjd.site-url>/<lang>?apercu=<jeton>`. Le jeton est `base64url(charge) . base64url(HMAC-SHA256)` ; la charge contient la
finalité (`accroche`) et l'instant d'expiration. `GET /api/public/accroche?lang=&apercu=<jeton>` renvoie la **version de
travail** si le jeton est valide (signature comparée en temps constant, non expiré, finalité attendue), avec
`apercu: true`, `Cache-Control: no-store` et **sans passer par le cache**. Jeton invalide, expiré ou absent : la version
publiée, sans bandeau (scénario US1-5, jamais d'erreur).

**Raison** : suit `plan-input.md` ; l'aperçu montre la vraie page (même rendu SSR, même CSS, même RTL) ; aucun état en
base ; le visiteur ne peut rien voir sans jeton. Dix minutes laissent le temps de relire sur un téléphone.

**Autorisation portée par le lien** : le site SSR n'a pas la session de l'administrateur ; c'est donc le jeton, délivré
à un administrateur connecté, qui ouvre la lecture du brouillon, **pour quiconque détient le lien** avant son
expiration. La spec le dit (US1-6) : un lien d'aperçu se partage comme un secret de courte durée.

**Risque accepté (revue sécurité SPEC 004)** : le jeton n'est lié ni à l'auteur ni à la version, et ne se révoque pas ;
quiconque obtient l'adresse lit le brouillon pendant 10 minutes (historique du navigateur, lien transféré, message de
repli de l'écran). Le contenu est destiné à être publié et la durée est courte ; lier le jeton à `modifie_le` pour
l'invalider à chaque enregistrement reste possible si le bureau l'exige. Le serveur de rendu répond aux aperçus par
`Cache-Control: private, no-store`, `X-Robots-Tag: noindex` et `Referrer-Policy: no-referrer` (le jeton ne part pas
dans l'en-tête `Referer`), d'après l'adresse **analysée** : un nom de paramètre encodé (`%61percu`) n'y échappe pas.

**Atténuations** : le jeton est dans l'URL, donc possiblement dans les journaux d'accès de Caddy et l'historique du
navigateur → durée courte, finalité unique, lecture seule, `Referrer-Policy` déjà posée par Caddy (spec technique §10),
page d'aperçu en `no-store` + `X-Robots-Tag: noindex`. Les photos du brouillon sont servies par leur adresse publique
(nom en UUID, non devinable ; SPEC 003) : l'aperçu ne révèle pas d'image à qui n'a pas le jeton.

**Écartées** : jeton aléatoire stocké en base (table, purge) ; aperçu rendu par l'admin (deux rendus à maintenir,
risque de divergence) ; session partagée entre admin et site (les deux origines diffèrent, cookie `SameSite=Lax`).

## R-05 — Clé de signature de l'aperçu

**Décision** : variable `CJD_APERCU_SECRET` (≥ 32 octets). Profil `prod` : démarrage refusé si vide. Autres profils :
clé aléatoire à chaque démarrage, avec un message d'avertissement (sans la clé).

**Raison** : un seul VPS en V1, mais plusieurs réplicas en V2 : la clé doit pouvoir être partagée. Jamais dans le dépôt
(CLAUDE.md, secrets).

**Écartées** : dériver la clé du secret de session (couplage entre deux mécanismes) ; clé aléatoire seule en production
(aperçus cassés à chaque redéploiement).

## R-06 — Mot mis en valeur : règle et découpe

**Décision** : à l'enregistrement, le mot (après `strip`) doit être une sous-chaîne du titre **de la même langue**, après
normalisation NFC des deux textes, casse et diacritiques respectés ; sinon 422 avec l'erreur de champ
`motValeur.fr` / `motValeur.ar` : « Doit apparaître tel quel dans le titre ». Un mot vide est valide (pas de mise en
valeur). Sur le site, la fonction pure `decouperTitre(titre, mot)` renvoie `{ avant, mot, apres }` autour de la **première
occurrence** ; sans occurrence, le titre est rendu entier. La règle est revérifiée à la publication.

**Raison** : `plan-input.md` (« première occurrence exacte ») ; NFC évite qu'un « é » saisi en deux caractères (clavier
ou copier-coller) diffère d'un « é » composé ; l'arabe est comparé tel que saisi (voyelles brèves comprises), comme
l'exige la spec. La validation côté API protège le site même si l'administrateur contourne l'écran.

**Écartées** : correspondance par mot entier (la spec dit « tel quel », « réussir » dans « réussirons » reste accepté et
l'aperçu le montre) ; comparaison insensible à la casse ou aux diacritiques (laisserait publier un mot qui ne sera pas
mis en valeur) ; découpe côté API (le site garde la main sur le rendu ; test de la fonction pure).

## R-07 — Texte brut, longueurs, saisie

**Décision** : tous les champs sont des **textes d'une ligne** : espaces de bord retirés, retours à la ligne et espaces
multiples ramenés à un espace, caractères de contrôle et de formatage bidirectionnel invisible (U+202A–U+202E,
U+2066–U+2069) refusés ; valeur vide ou blanche → `NULL`. Longueurs (titre 90, intro 220, boutons 24) comptées en
**points de code** après NFC, identiquement côté API (`codePointCount`) et côté écran (`Array.from(texte).length`).
Rendu : interpolation Angular (échappement), jamais `innerHTML`.

**Raison** : la spec impose « texte brut » (FR-015) et des limites visibles par compteur (`168 / 220`) ; compter en
points de code évite qu'une lettre arabe avec voyelle brève ou un caractère hors plan de base soit comptée double. Les
caractères de contrôle bidirectionnels invisibles permettraient d'inverser l'affichage d'un texte (spoofing) ; aucun
cas d'usage légitime ici.

**Écartées** : introduction sur plusieurs paragraphes (la maquette montre un bloc continu ; à rouvrir si le bureau le
demande) ; Markdown (inutile, surface d'attaque).

## R-08 — Publication : ce qui est bloquant, ce qui avertit

**Décision** (clarification 3) — `POST …/publier` **refuse** (422, liste d'erreurs par champ) si : un champ français
(titre, introduction, bouton 1, bouton 2) est vide ; aucune photo ; la photo n'a pas de description FR
(`MediasApi.sansDescriptionFr`) ou pas de description AR (`MediasApi.image(id, AR).altAbsente()`) ; le mot est absent du
titre. Les **champs AR de texte vides** ne bloquent pas : la réponse de `GET /api/admin/accroche` fournit
`champsArVides` (calculé sur la version de travail) que l'écran affiche avant confirmation, et la réponse de
publication le rappelle (`avertissements`). L'**enregistrement** n'exige rien d'autre que le respect des limites et la
règle du mot.

**Raison** : le français est la langue de référence ; l'arabe incomplet reste publiable avec avertissement (spec). Le
serveur ne demande pas de « confirmation » : l'écran affiche l'avertissement et le bouton de confirmation, l'API reste
simple et idempotente.

**Écartées** : drapeau `confirmerArabeIncomplet` dans la requête (état de plus, sans gain de sécurité) ; bloquer
l'enregistrement pour un champ vide (perdrait le travail en cours, contredit FR-017).

## R-09 — Cache public et délai de 60 s

**Décision** : cache Caffeine `accroche-public` (une entrée par langue), 30 s d'expiration de sécurité, **vidé après
validation** de la transaction de publication (`@TransactionalEventListener(AFTER_COMMIT)` sur un événement
`AccrochePubliee`), exactement comme `CachePublic` des paramètres. `Cache-Control: public, max-age=30` ; ajouter le nom
au `cache-names` de `application.yml`. Les réponses d'aperçu contournent le cache.

**Raison** : la SPEC 002 a déjà démontré que 30 s côté API + 30 s côté site tiennent la promesse « dans la minute »
(SC-002 : 100 % < 60 s). *État réel (revue SPEC 004) : le rendu serveur du site n'ajoute aujourd'hui aucun cache ; le
délai est donc de 30 s au plus. Le second délai de 30 s n'existera que si la SPEC 008 ou Caddy met les pages en cache ;
la marge de 30 s est conservée pour cela.* Vider après commit empêche une lecture concurrente de remettre l'ancienne valeur en cache.

**Écartées** : pas de cache (aucun gain à s'en passer, mais charge inutile pour une page vue à chaque visite) ;
invalidation avant commit (risque de cache périmé).

## R-10 — Dépendances entre modules

**Décision** : `contenus` dépend de `commun`, `medias.api` (image publique, descriptions) et `auth.api`
(`NomsUtilisateurs`, `UtilisateurActuel`). Il **implémente** `FournisseurUsageMedias` : `usagesDe(mediaId)` renvoie un
usage `ACCROCHE` si le média est la photo publiée **ou** celle du brouillon. Un test de garde vérifie les deux cas et que
`medias` ne dépend toujours pas de `contenus` (`modules.verify()`).

**Raison** : sans ce bean, `NettoyageMedias` supprimerait au bout de 30 jours la photo d'une accroche en ligne (SPEC 003,
plan « Périmètre »). Le diagramme §7.1 de la spec technique omet `auth` pour `contenus` : à corriger lors de cette
livraison (une ligne), l'API `auth.api` étant faite pour cela.

## R-11 — Repères et textes du site

**Décision** : le site affiche, pour tout champ vide de la langue demandée, la clé `accroche.repere` (« [À CONFIRMER] »
en français ; « [بانتظار التأكيد] » en arabe, sur le modèle de `image.descriptionAbsente`) ; la photo absente donne un
bloc neutre au ratio 3:2 avec ce repère. Le bandeau d'aperçu utilise `accroche.apercu` (« Aperçu — non publié » ;
« معاينة — غير منشورة »). L'API renvoie `null` pour un texte vide : elle n'invente rien et ne connaît pas les repères.

**À faire valider** : les deux traductions arabes ci-dessus sont proposées par l'équipe technique ; le bureau doit les
relire avant la mise en ligne (principe V : rien d'inventé).

**Écartées** : repère servi par l'API (comme les paramètres : il y est en français pour les deux langues, ce qui serait
faux pour un arabe) ; texte français de repli (interdit par la clarification 1).

## R-12 — Cibles des boutons

**Décision** : fixes dans le site : bouton principal → `#don`, bouton secondaire → `#contact` (ancres des sections
« Nous soutenir » et « Contact », ordre de la page : spec fonctionnelle SPEC 008). L'API n'expose aucun lien.

**Raison** : FR-010 (les liens ne sont jamais modifiables) ; un lien jamais saisi ne peut pas être détourné vers un site
tiers. Le site SPEC 008 doit poser les `id` ; en attendant, les ancres sont sans effet (la page n'a pas encore ces
sections) mais ne cassent rien.

**Note maquette** : `BO-Mobile-Page` montre « Faire un don » / « Devenir bénévole » comme libellés d'exemple. La
spec fonctionnelle fixe les cibles « Nous soutenir » et « Contact » : un libellé « Devenir bénévole » pointera vers le
contact. Les libellés restent au choix du bureau.

## R-15 — Description et recadrage de la photo en ligne : dérogation assumée

**Décision** (clarification du bureau, option A) : la description FR / AR et le recadrage appartiennent au **média** (SPEC 003,
`PATCH /api/admin/medias/{id}`) ; quand la photo concernée est celle de la version publiée, la modification est visible
sur le site sans « Publier » (au plus 60 s : le cache de l'accroche expire en 30 s). C'est une dérogation au principe VI,
à l'écran et dans la spec (FR-018) ; elle est tracée par le journal des médias (`media.*`, SPEC 003). Le **choix** de la
photo reste dans le cycle Enregistrer / Publier. L'API d'administration expose `photoPublieeId` pour que l'écran sache
si la photo affichée est celle qui est en ligne.

**Raison** : corriger une faute dans une description ou ajuster un cadrage ne doit pas obliger à renvoyer la photo ; les
deux autres options touchaient la SPEC 003 (refuser les modifications d'un média « en ligne », ou copier le média à chaque
modification).

**Écartées** : B, interdire de modifier la photo en ligne (ajout d'un champ à `UsageMedia` et refus dans la route de
modification) ; C, copie du média et bascule à la publication (coûteux).

**Conséquence assumée** : un administrateur peut retirer la description d'une photo en ligne ; la photo reste affichée avec
le repère « description à confirmer » (le principe V l'exige déjà), et la prochaine publication sera refusée tant que la
description manque.

## R-13 — Brouillon local de l'écran

**Décision** : l'écran sauvegarde la saisie en cours dans `sessionStorage` (clé propre à l'accroche, effacée après
enregistrement réussi), comme prévu par la spec technique §9.2, pour survivre à une coupure réseau mobile. La saisie
restaurée est comparée à la version serveur : si la `version` a changé entre-temps, l'écran signale le conflit au lieu de
restaurer sans avertir.

**Raison** : usage au téléphone en 4G (SC-001). Données non sensibles (texte du site, destiné à être public).

**Écartées** : `localStorage` (persiste entre sessions et comptes sur un téléphone partagé).

## R-14 — Maquettes de l'accroche (principe X, tâche T004)

Relues : `BO-Mobile-Page`, `BO-PC-Page`, `Desktop`, `Mobile-AR`, `jetons.md`.

**Écran d'administration**
- **Mobile (390 px)** : en-tête « Page d'accueil » + pastille d'état (« Publié ») ; onglets « Français » / « العربية » ;
  bloc « Photo principale » (aperçu, bouton « Changer la photo », aide « Commune aux deux langues. ») ; champs Titre,
  « Mot mis en valeur (en or) », « Texte d'introduction » avec compteur `168 / 220`, « Bouton principal », « Bouton
  secondaire » ; barre fixe en bas « Aperçu » (contour) / « Publier » (or).
- **PC (1440 px)** : en-tête « Page d'accueil » avec pastille d'état et ligne « Accroche en haut du site · modifiée le
  27 sept. » ; boutons « Aperçu », « Enregistrer », « Publier » en haut à droite. Colonne gauche : carte « Photo
  principale » (aperçu, « Remplacer », « Recadrer », aide « Format paysage conseillé (3:2). Compressée
  automatiquement. », **descriptions FR et AR de l'image** avec leurs aides). Colonne droite : deux colonnes FR | AR,
  chacune avec une pastille « Complet » et ses cinq champs ; aide sous le mot en valeur « Doit apparaître tel quel dans
  le titre. » ; note de pied « Les liens des boutons (dons, contact) sont fixes : seuls les libellés se modifient ici. »
- Les descriptions de l'image sont celles du sélecteur de la SPEC 003 (`cjd-media-picker`) : on ne les duplique pas.

**Bloc d'accroche du site**
- Fond `nuit`, pleine largeur. Mobile : titre, introduction, deux boutons, puis photo. PC : texte à gauche, photo à
  droite dans un cadre arrondi doublé d'un filet or décalé ; petits carrés décoratifs en haut à droite (décor, à traiter
  en CSS seulement, sans image).
- Titre blanc en Bricolage Grotesque, mot mis en valeur en `or` ; introduction en `blanc` atténué ; bouton principal
  plein `or` texte `nuit` (« Faire un don »), bouton secondaire contour clair (« Devenir bénévole »).
- En arabe, la mise en page est le miroir exact (texte à droite, photo à gauche), police Readex Pro.
- `jetons.md` : « or sur `nuit` uniquement en grande taille » : respecté (le mot en or est dans un titre).

**Conséquence sur le plan** : l'écran de la page d'administration est organisé en trois blocs (en-tête et actions, carte
photo, deux colonnes de langues) ; le bloc de site n'ajoute aucune image décorative.

