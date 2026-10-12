# Research — SPEC 008

**R-01 Aucun point d'API agrégé.** Décision : conserver un résolveur par bloc (`hero`, `findings`, `actions`, `team`,
`settings`, + `about`) en parallèle, au lieu du `/api/public/page` de la spec technique §9.1. Raison : les blocs existent
déjà, ont leur cache et leur contrat ; un agrégat dupliquerait leurs droits et leurs caches. Alternative écartée :
`/api/public/page` (nouveau couplage entre modules `content`, `team`, `settings`).

**R-02 Nommage.** « Qui sommes-nous » = `About` (table `about`, une seule ligne) ; « Mission » = `AboutMission` (table
`about_mission`) ; « Vision » = `vision` ; « Zone d'action » = `actionArea` ; « Présentation » = `presentation`. Routes :
`/api/admin/about` (GET, PUT) ; publique : `/api/public/about?lang=` ; écran `/about`. Ajoutés à `docs/glossary.md` avant le
code.

**R-03 « À propos » sans cycle de publication.** Décision : colonnes uniques, publication immédiate, verrou optimiste
`version` avec auteur et heure (comme 007), journal d'activité, cache public vidé après validation. Raison : spec
(Hypothèses) ; texte court et rarement changé. Alternative écartée : brouillon/aperçu/publication de la SPEC 004
(complexité sans besoin exprimé).

**R-04 Missions.** Décision : table fille `about_mission(id, about_id, label_fr, label_ar, position)`, remplacées en bloc à
chaque `PUT` (liste complète, ≤ 8, ordre = position du tableau). Raison : une seule écriture atomique, pas d'API par
mission. Une mission sans libellé FR est refusée ; sans libellé AR, elle est masquée sur `/ar`.

**R-05 Panne de l'API et dernier contenu connu.** Décision : un intercepteur HTTP **côté serveur uniquement** mémorise la
dernière réponse réussie de chaque GET public (clé = URL, mémoire du processus, durée de vie 24 h) et la ressert si
l'API échoue. Si aucune page n'a pu être construite (ni réponse ni mémoire pour `hero` **et** `settings`), la route rend le
composant « Site en maintenance » avec le statut 503 (`Retry-After: 60`, `Cache-Control: no-store`) ; le lien WhatsApp
n'apparaît que si le téléphone est en mémoire. Alternative écartée : cache disque ou Redis (exploitation plus lourde).

**R-06 Cache des pages.** _(Compromis à confirmer : `stale-while-revalidate=600` vient de plan-input ; il peut faire voir une page vieille de plus d'une minute dans un navigateur avant la revalidation. Aucun cache partagé n'existe en V1 (Caddy ne met rien en cache). Réduire à 60 si le bureau veut la garantie stricte de FR-015.)_ Décision : le serveur ajoute `Cache-Control: public, max-age=60, stale-while-revalidate=600` aux
pages `/fr` et `/ar` rendues avec succès (jamais aux aperçus, déjà `private, no-store`, ni au 503). Raison : plan-input ;
cohérent avec « visible en moins de 60 s ».

**R-07 Polices.** Décision : auto-hébergées (sous-ensembles latin et arabe), `font-display: swap`. La précharge de la police
des titres, prévue par plan-input, a été **retirée** : mesurée avec Lighthouse « mobile 4G lente », elle faisait passer le LCP
de 3,0 à 3,3 s (41 ko de plus en concurrence avec le CSS). État à vérifier au début de l'implémentation : si des polices sont encore chargées depuis un
domaine tiers, c'est un défaut à corriger ici (FR-007, SC-004).

**R-08 Écarts maquette.** (a) Écran d'administration « Qui sommes-nous » : pas de planche → composé comme « Bureau » (deux
colonnes FR/AR sur ordinateur, onglets FR/AR au téléphone, compteurs, liste ordonnable `ui-sortable-list`). (b) Les valeurs
d'exemple de la fiche (13 mai 2025, Nouakchott, FA 0100003) sont des données de maquette : jamais en migration. (c) Le bloc
de contact de la maquette contient le formulaire : il relève de la SPEC 009, remplacé ici par l'emplacement et les
coordonnées. (d) La maquette montre « Devenir bénévole » vers le contact : lien fixe vers `#contact`.

**R-09 Ancre conservée au changement de langue.** Décision : le sélecteur est un lien `href="/<autre>"` ; un petit script
d'amélioration progressive y ajoute le fragment courant (`location.hash`) au clic et à chaque changement d'ancre. Sans
JavaScript, le lien mène au haut de l'autre page (le serveur ne connaît pas le fragment) : FR-008 est ajusté en ce sens.

**R-10 Apparitions et compteurs.** Décision : une directive `cjdReveal` pose une classe quand l'élément entre dans la fenêtre
(`IntersectionObserver`), animation en CSS ; sans `IntersectionObserver` ou avec `prefers-reduced-motion`, la classe finale est
posée d'emblée ; le rendu serveur contient déjà l'état final (aucun contenu caché sans JavaScript). Le compteur existant
(`count-up`, SPEC 005) respecte déjà `prefers-reduced-motion`.

**R-11 Référencement.** Décision : `SeoService` (Title, description, `og:*`, `twitter:*`, `link rel=canonical` et
`alternate hreflang` y compris `x-default` → `/fr`) et JSON-LD `NGO` (nom, logo, URL, `sameAs` = réseaux renseignés, adresse
si le siège est renseigné) ; l'URL absolue vient de `CJD_SITE_URL` (jamais codée). Sans accroche publiée : titre = nom de
l'association seul, ni image ni description (Clarifications).

**R-12 `sitemap.xml` et `robots.txt`.** Décision : générés par l'API (spec technique §9.1), exposés en
`/api/public/sitemap.xml` et `/api/public/robots.txt`, et routés par Caddy depuis `/sitemap.xml` et `/robots.txt` ; en
développement, l'application Angular n'y touche pas. `sitemap.xml` : `/fr` et `/ar` avec alternatives, plus la
section « Transparence » seulement si `TransparencyPresence` répond vrai (faux tant que la SPEC 015 n'est pas livrée).
`robots.txt` : tout autoriser, `Disallow: /api/ /admin`, ligne `Sitemap:`. Alternative écartée : fichiers statiques
(l'adresse du site et la présence d'un bilan changent).

**R-13 Droits.** URL : `GET/PUT /api/admin/about` = ADMIN pour l'écriture ; `GET` = ADMIN ou EDITOR ; `@PreAuthorize` en
défense en profondeur ; `/api/public/about`, `/sitemap.xml`, `/robots.txt` sans session.

**R-14 Accessibilité de la navigation.** Décision : lien d'évitement « Aller au contenu » ; bouton de menu
(`aria-expanded`, `aria-controls`), fermeture par Échap, par choix d'un lien et par clic extérieur, focus rendu au bouton ;
sur ordinateur, barre de navigation visible sans bouton ; ancre cible avec `scroll-margin-top` (en-tête fixe) ; l'état
courant (`aria-current`) suit la section visible seulement avec JavaScript.

**R-15 Lien WhatsApp.** Décision : `https://wa.me/<indicatif pays + numéro à chiffres>?text=<message encodé>` (indicatif : constante nommée) ; le message est
une clé de dictionnaire (FR et AR), jamais inventé côté code ; masqué si le téléphone est vide (SPEC 002 FR-010). Le numéro
affiché vient de `display`, le lien du numéro normalisé.

**R-16 Cache de transfert et adresse de l'API.** Décision : côté serveur, `ApiBaseBackend` (sous tous les intercepteurs)
remplace l'origine des appels `/api/…` par `API_INTERNAL_URL`. Le cache de transfert d'Angular voit donc la même adresse
relative des deux côtés et le navigateur ne refait aucun appel. Constat de mesure : avec une adresse absolue côté serveur,
les clés différaient (8 appels en double, LCP mobile 3,3 s au lieu de 2,4 s). `HTTP_TRANSFER_CACHE_ORIGIN_MAP` n'est pas
utilisable ici : Angular ignore une origine de correspondance vide. L'adresse interne n'apparaît pas non plus dans le HTML.

**R-17 Compression.** Décision : le serveur de rendu compresse ses réponses (`compression`). Lighthouse CI mesure ce
serveur seul : sans compression, 624 ko (JS 314 ko) et LCP mobile 3,0 à 3,3 s ; avec, 286 ko et 1,5 s. Derrière Caddy
(`encode zstd gzip`), une réponse déjà encodée n'est pas recompressée.
