# Research — Parité desktop des écrans livrés

## R-01 Un composant de mise en page pour l'authentification
- **Decision** : `bo-auth-shell` (`admin/layout`) : au-dessous de `lg`, l'en-tête bleu actuel ; à partir de `lg`, grille `560 px | 1fr` avec le panneau d'accroche (logo, texte, mention) à gauche et le contenu centré (440 px) à droite. Il projette le contenu de chaque page (`<ng-content>`).
- **Rationale** : connexion, lien magique, invitation et mot de passe partagent la même mise en page desktop ; quatre copies de balisage violeraient la règle « motif sur deux écrans = composant ».
- **Alternatives** : copier le balisage (dette) ; mettre le composant dans `ui` (il contient du texte propre au backoffice, la règle l'interdit).
- Marque : cercle « CJD » (voir R-03) ; texte du panneau : repris des planches (« Le site du club, entre les mains du bureau. », etc.), c'est du libellé d'interface, pas une donnée.

## R-02 Paramètres : colonnes ≥ lg, sections repliables < lg
- **Decision** : sous `lg`, comportement actuel (bouton de section avec `aria-expanded`). À partir de `lg`, toutes les sections sont ouvertes et en deux colonnes ; le bouton de section ne replie plus. Obtenu sans JavaScript de mise en page : la section reste dans le DOM, les classes `lg:` imposent l'affichage ouvert et le bouton perd son rôle replié (bouton rendu non focusable à `lg` avec `tabindex="-1"`, `lg:pointer-events-none`, indicateur ▾ masqué). Le composant n'expose `aria-expanded` que sous `lg` (lecture de `matchMedia` par un signal).
- **Rationale** : `aria-expanded="false"` sur une section visible serait faux pour un lecteur d'écran ; il faut donc un signal de viewport pour le seul attribut ARIA, pas pour la mise en page.
- **Alternatives** : `<details>` (pas de contrôle fin du clavier mobile existant) ; deux balisages distincts (duplication).
- « Enregistrer » : dans l'en-tête de page à partir de `lg` (bouton lié au formulaire par `form="form-settings"`) ; collant en bas sous `lg` (inchangé). Un seul des deux est visible à la fois.

## R-03 Lien magique, invitation, mot de passe : pas de planche desktop
- **Constat (2026-10-10, en lisant `app.routes.ts`)** : la connexion et la page d'ouverture du lien (qui sert aussi à l'invitation) sont **hors** de la coque ; l'écran « Mon mot de passe » est une page **protégée à l'intérieur** de la coque (menu latéral ou barre d'onglets).
- **Decision (corrigée)** : `bo-auth-shell` sert la connexion et la page de lien. « Mon mot de passe » garde la coque et, à partir de `lg`, présente son formulaire dans une carte centrée sous un en-tête de page (`bo-page-header`), comme les autres pages protégées ; il ne reprend donc pas le panneau d'accroche. Si la personne qui conçoit publie une planche différente, on ajuste avant implémentation.
- **Logo** : les planches affichent le logo du club ; le dépôt n'en contient pas (il se téléverse dans les paramètres, spec 002) et la connexion n'a pas d'appel public pour le lire. Le panneau affiche donc la marque « CJD » en cercle, comme le menu latéral, jusqu'à ce que le logo soit exposé publiquement (écart consigné).
- **Alternatives** : laisser ces écrans en une colonne étroite sur grand écran (contraire à la v1.2).

## R-04 Utilisateurs : page séparée ou section de Paramètres ?
- **Constat** : la planche `BO-PC-Parametres` place les utilisateurs dans la page Paramètres (`#utilisateurs`) ; le code et la navigation de la spec 016 ont deux écrans (`/settings`, `/settings/users`) avec deux entrées de menu.
- **Decision** : conserver deux routes (aucun changement de navigation, de lien profond ni de test) et donner à `/settings/users` la présentation de la section de la planche (carte pleine largeur, tableau, pied de rôles). L'écart de structure avec la planche est assumé.
- **À valider par l'équipe** : fusionner les deux écrans serait un changement de navigation (spec 016) et de parcours (spec 001), donc une spec à part si souhaité.
- **Alternatives** : intégrer la section dans Paramètres (change la navigation et les tests d'invitation).

## R-05 Tableau des utilisateurs : un balisage ou deux ?
- **Decision** : `<table>` (en-têtes `<th scope="col">`) à partir de `lg` et la liste actuelle en dessous, affichés par `hidden lg:block` / `lg:hidden` ; les deux sont alimentés par le même `@for`. Le contenu masqué par `display: none` est ignoré par les technologies d'assistance.
- **Rationale** : un tableau natif est le plus accessible sur desktop ; transformer un tableau en cartes en CSS pur dégrade la sémantique.
- **Alternatives** : tableau unique en CSS « cartes » (sémantique perdue) ; liste seule (contraire à la planche).
- **Coût** : les tests Playwright doivent cibler l'élément visible ; les noms accessibles des boutons sont identiques dans les deux balisages.

## R-06 Glisser-déposer dans `ui-media-picker`
- **Constat** : aucun gestionnaire `dragover`/`drop` dans `media-picker.ts` ni `.html` (recherche faite le 2026-10-10).
- **Decision** : la zone du sélecteur écoute `dragenter`/`dragover` (survol visible, `preventDefault`) et `drop` ; le premier fichier est traité par la **même méthode** que le choix par bouton (mêmes contrôles, mêmes erreurs). Plusieurs fichiers : le premier est retenu avec un message. Tant qu'un sélecteur est affiché, un `dragover` et un `drop` de fichiers sur la fenêtre sont neutralisés (`preventDefault` sur `window`) pour que le navigateur n'ouvre pas le fichier à la place de l'application ; le gestionnaire est retiré avec le composant (aucun effet sur les écrans sans sélecteur). Alternative clavier = le bouton « Choisir une photo » existant (WCAG 2.5.7).
- **Alternatives** : zone de dépôt sur toute la page (risque de dépôts involontaires) ; bibliothèque tierce (interdit sans justification).

## R-07 Recadrage : déjà accessible à la souris et au clavier
- **Constat** : `media-crop.html` offre déjà la zone déplaçable (`pointerdown/move/up`), les flèches (Maj pour aller plus vite), quatre boutons de déplacement, le curseur de zoom, Échap, `aria-live` sur la zone choisie et `cdkTrapFocus`. L'audit initial (« tactile seul ») était inexact.
- **Decision** : FR-005 est **déjà satisfait** ; le travail se limite à des **tests** (Vitest : clavier et souris ; Playwright : recadrage au clavier seul) et à vérifier que les touches `+` et `−` du zoom existent, sinon à les ajouter (une ligne dans `key()`).
- **Alternatives** : réécrire le recadrage (inutile).

## R-08 Traçabilité des planches manquantes
- **Decision** : ajouter `BO-PC-Action` (spec 006) et `BO-PC-Message` (spec 009) à la table de traçabilité de la spec fonctionnelle ; la **conception** des planches revient à la personne qui tient l'artifact. Cette spec ne modifie pas l'artifact (règle du projet).
- Les planches de la caisse existent déjà côté artifact (`BO-PC-Operation`, `BO-PC-Validation`, `BO-PC-Rapports`, `BO-Mobile-Rapports`) alors que `docs/design/` est en retard : mise à jour de la copie de secours listée comme tâche annexe.

## R-09 Tests
- Vitest : `bo-auth-shell` (classes, projection), settings (sections ouvertes ≥ lg, `aria-expanded` seulement < lg), users (tableau + liste), media-picker (drop valide, drop refusé, plusieurs fichiers), crop (clavier, souris).
- Playwright : parcours existants rejoués ; un test de capture à 1440 px par écran pour la comparaison visuelle aux planches (rapport `revue-a11y-rtl`).

## Constats d'exécution

### T001 et T004 (2026-10-10)
- Planches relues sur l'artifact distant (version 1791589009-4567) : `BO-PC-Connexion`, `BO-PC-Parametres`, `BO-Mobile-Connexion` ; aucun écart nouveau par rapport à la spec. L'artifact contient aussi `BO-PC-Operation`, `BO-PC-Validation`, `BO-PC-Rapports` et `BO-Mobile-Rapports`, absentes de `docs/design/`.
- État de départ : `npx playwright test` = 47 réussis, 5 ignorés par conception, 0 échec (pile : API sur 8090, car `cozeloop-app` a redémarré et occupe de nouveau 8080).

### US3 (T018 à T023)
- Glisser-déposer ajouté à `ui-media-picker` ; 9 tests Vitest (`dropzone.spec.ts`) et 2 parcours Playwright. Garde de page sur `window` retirée à la destruction.
- Recadrage : touches `+`, `=`, `-`, `_` (Maj : pas de 0,5) ajoutées ; 2 tests Vitest ; parcours Playwright au clavier seul.
- Piège : le serveur de développement du backoffice sert `dist/ui` ; après toute modification de `ui`, lancer `npx ng build ui` puis relancer `start:admin` (et `start:site`).
- Arrondi : un zoom + puis − déplace le cadre d'un pixel au plus (recentrage), comme le curseur.

### Régression Lighthouse corrigée en cours de route (T029)
- Après US1 et US2, `npm run lighthouse` a échoué en mobile (LCP 2 552 ms pour 2 500, poids 366 Ko pour 363 Ko). Cause : Tailwind scanne tout l'espace de travail, donc les classes ajoutées côté backoffice (`560px`, `size-22`, `grid-cols-2`…) se retrouvaient dans le CSS du **site public** (30 Ko). Aucun code de `ui` ni d'`admin` n'était dans le JavaScript du site (vérifié : `guardPage`, `dropzone`… absents).
- Correction : `@source not "../../admin";` dans `projects/site/src/styles.css`. CSS du site : 30,1 Ko → 18,8 Ko (4,1 Ko compressés) ; poids de la page 363 → 354 Ko ; LCP mobile 2 458 à 2 467 ms (seuil 2 500) ; accessibilité 1,00. Marge LCP toujours étroite (sans photo ni Caddy).
- À retenir : ne jamais lancer `ng build ui` pendant que `start:admin` tourne (le serveur plante) ; le relancer ensuite.
