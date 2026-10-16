# Bilan des revues — SPEC 004 (2026-10-09)

Revues lancées sur l'arbre de travail de la branche `004-page-accueil` (rien n'était encore commité).
Aucun point bloquant côté conformité ni sécurité ; un point bloquant d'accessibilité (onglets au clavier), corrigé.

## revue-spec

Toutes les exigences FR-001 à FR-018 et SC-001 à SC-007 sont couvertes ; chaque scénario d'acceptation (US1 à US4) a un test.

| Constat | Suite donnée |
|---|---|
| T066 cochée alors que Lighthouse n'a pas été lancé | Tâche reformulée : mesure faite avec le profil « 4G lente » émulé par DevTools (481 Ko, LCP 1,9 s) ; **Lighthouse rejoué le 2026-10-10 par la spec 019 (mobile 4G lente : LCP 2,4 à 2,5 s, 363 Ko, sans photo) ; à remesurer avec photo sur le VPS avec Caddy** (`quickstart.md`) |
| T070 (parcours manuel, chronométrage SC-001) | **Laissée ouverte** : le parcours est couvert par l'E2E (11 interactions, limite 14) ; le chronométrage manuel au téléphone reste à faire à la recette |
| Documentation d'un « cache côté site » qui n'existe pas | `research.md` R-09 et `docs/exploitation.md` corrigés : 30 s au plus aujourd'hui |
| Boutons `#don` et `#contact` sans cible tant que la SPEC 008 n'est pas livrée | **Reporté à la SPEC 008** (elle pose les `id` des sections) ; boutons inertes d'ici là |
| API injoignable → repères à la place de l'accroche publiée | Assumé : la page ne doit pas casser (`accroche.resolver.ts`) |
| Sélecteur de photo (`terminer()`, file d'attente), `tsconfig.spec` (+ `node`), `SPRING_PROFILES_ACTIVE=prod` | Dans le périmètre (T058, R-05) ; aucune dépendance ajoutée |

## revue-securite

| Constat | Gravité | Suite donnée |
|---|---|---|
| `req.url.includes('apercu=')` contournable par `%61percu` : l'aperçu perdait `no-store` / `noindex` | Moyen | Corrigé : adresse **analysée** (`apercu-url.ts`), testée avec la variante encodée |
| Jeton d'aperçu porté par l'URL, non lié à l'auteur ni révocable (10 min) | Moyen | **Risque accepté**, consigné dans `research.md` R-04 ; liaison à `modifie_le` possible si le bureau l'exige |
| `Referer` portant le jeton vers `/media` | Faible | Corrigé : `Referrer-Policy: no-referrer` sur les aperçus |
| Profil `prod` sans fichier de configuration | Faible | Noté dans `docs/exploitation.md` |
| Jeton transmis en double (`?apercu=a&apercu=b`) | Faible | Retombe sur la version publiée ou 400 ; sans conséquence |
| Course entre suppression d'une photo de brouillon et enregistrement | Faible | Accepté : `photo()` retombe sur « pas de photo » |

Conforme : routes admin par URL (403 avant le corps), HMAC en temps constant, refus de démarrer en prod sans clé,
aperçu hors cache, aucun `innerHTML`, journal sans le texte, garde des médias, `sessionStorage` sans secret.

## revue-a11y-rtl

| Constat | Gravité | Suite donnée |
|---|---|---|
| Onglets de langue inatteignables au clavier (pas de flèches) | **Bloquant** | Corrigé : flèches, Début, Fin, focus suivant la sélection ; tests ajoutés |
| Barre d'actions avant les champs dans l'ordre de tabulation | À corriger | Corrigé : barre placée après le formulaire dans le DOM, collée en bas de l'écran (aussi sur PC) |
| Panneaux `role="tabpanel"` sans onglets visibles sur PC | À corriger | Corrigé : `tabpanel` sous 1024 px, `group` nommé par son titre au-delà |
| Onglet « العربية » sans `lang="ar"` | À corriger | Corrigé |
| Retour du focus après Échap fragile | À corriger | Corrigé : le focus revient au déclencheur après l'événement `close` |
| Alertes multiples (une par champ + la région globale) | À corriger | Corrigé : plus de `role="alert"` par champ (erreur liée par `aria-describedby`, focus sur le premier champ) |
| Contenu principal hors `<main>` côté site | À corriger | Corrigé : l'accroche est dans `<main>` |
| Boutons `#don` / `#contact` vers des ancres inexistantes | À corriger | **Reporté à la SPEC 008** |
| Textes en dur « C.J.D. » / « Club des Jeunes de Dafort » | Remarque | Squelette hérité, remplacé par la SPEC 008 |
| Maquette : « Enregistrer » ajouté, compteur sur chaque champ, « ← » en texte | Remarque | Écarts mineurs acceptés ; actions en bas aussi sur PC (maquette PC : en haut) |
