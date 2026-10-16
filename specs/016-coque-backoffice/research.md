# Research: Coque du backoffice

## R-01 — Bascule menu latéral / barre d'onglets

**Décision** : CSS seul, `lg:` (1024 px) de Tailwind ; les deux navigations sont dans le DOM mais une seule est affichée
(`hidden lg:flex` / `lg:hidden`).
**Raison** : aucune logique JS, pas de `BreakpointObserver`, pas de rechargement ni de perte d'état ; fidèle à la spec technique §9.2.
**Alternatives** : `BreakpointObserver` + `@if` (détruit l'état de la navigation à chaque bascule, ajoute du code) ; `matchMedia` maison (idem).
**Point d'attention** : un élément masqué par `display: none` sort de l'arbre d'accessibilité — pas de doublon pour les lecteurs d'écran.

## R-02 — Une seule définition de la navigation

**Décision** : `layout/navigation.ts` exporte `NAV_GROUPS` (groupes → entrées `{ id, label, route, fragment?, icon, roles, tab?, treasurerTab? }`).
`NavigationService` en dérive : `sidebarGroups()`, `tabs()`, `moreGroups()` (entrées hors onglets), `badge(id)`.
**Raison** : SC-003 (une seule modification pour ajouter un écran) ; le menu, les onglets et « Plus » ne peuvent plus diverger.
**Alternatives** : trois listes dans trois composants (dérive garantie) ; tirer la liste des routes (`Route.data`) — couple la navigation au routeur et ne porte pas les groupes ni les icônes.

## R-03 — « Écran livré »

**Décision** : une entrée est *livrée* si une route correspondante existe dans `app.routes.ts` ; on l'exprime par un champ `delivered: true` dans `navigation.ts`, mis à jour par chaque spec qui livre un écran, et un test vérifie que chaque route d'une entrée `delivered` est bien déclarée.
**Raison** : pas de lien mort (SC-004) sans magie à l'exécution ; l'oubli est attrapé par le test.
**Alternatives** : lire `Router.config` à l'exécution (fragile avec le chargement paresseux) ; afficher toutes les entrées grisées (contredit « rien d'inventé »).

## R-04 — Rôles

**Décision** : chaque entrée porte `roles: Role[]` ; le filtrage utilise `SessionService.user().role`. Les gardes de route (`roleGuard`) restent inchangées et font foi.
**Raison** : la visibilité est ergonomique (FR-004) ; le contrôle d'accès reste serveur (constitution VII).
**Note** : le rôle `TREASURER` n'existe pas encore dans `Role` ; le jeu d'onglets « trésorier » est défini dans `navigation.ts` mais activé par la SPEC 013.

## R-05 — Icônes

**Décision** : composant `ui-icon` avec un dictionnaire de tracés SVG (24×24, trait 1,8) repris de la maquette, `aria-hidden="true"` ; le sens (chevron) s'inverse en RTL.
**Raison** : aucune dépendance, aucun octet de police, couleur héritée (`currentColor`).
**Alternatives** : bibliothèque d'icônes (dépendance, > 20 ko) ; SVG copié dans chaque gabarit (duplication, interdit par la règle « composant réutilisable »).

## R-06 — Écarts à la maquette (assumés)

1. Entrées du menu latéral à 44 px de haut (maquette : 38 px) — zone tactile minimale (constitution II).
2. Décalage de l'indicateur actif du menu (`margin-left: -4px`) en propriété logique (`-ms-1`).
3. « Mon mot de passe » porté par la carte de la personne (la maquette ne montre pas cet accès).
4. Couleurs du menu sombre : jetons ajoutés (`navy-text` #c9d6ec, `navy-muted` #8fa6cc) — contraste ≥ 4,5:1 sur `navy` vérifié ; séparateur `line-soft` #efece3 et fond d'icône `blue-soft` #eaf1fb.
5. Les données de la maquette (nom « Salou Camara », pastilles « 3 », « 2 ») ne sont pas reprises : tout vient de la session et de l'API.

### Comparaison finale aux planches distantes (T034, version `1791477701-849a`, 2026-10-10)

Planches relues : `BoSidebar`, `BoTabbar`, `BO-Mobile-Plus`, `BO-PC-Accueil`, `BO-Mobile-Accueil`. Comparaison faite sur le code des planches (la pile de dev n'a pas pu tourner : ports 5432 et 8080 pris par d'autres projets), pas par captures.

6. Le menu latéral s'appelle « Menu du backoffice » (la maquette réutilise « Navigation du backoffice » pour le menu et la barre d'onglets) : deux repères de même nom seraient ambigus pour un lecteur d'écran.
7. « Voir le site » : la maquette le met dans l'en-tête PC (avec la recherche et « Nouvelle action », hors périmètre). La coque (FR-007) le porte dans le pied du menu latéral, au-dessus de la carte de la personne.
8. Carte de « Plus » : la maquette mène vers « Utilisateurs » ; ici vers « Mon mot de passe » (écart 3).
9. Groupes « Échanges » et « Finances », pastilles « 1 à confirmer » / « 2 à valider » et onglets Actions / Actualités / Messages : écrans non livrés, donc absents (aucun lien mort).
10. Aucun autre écart relevé (largeur 264 px, fond `navy`, indicateur or, pastille d'onglet `error`, séparateurs, tailles d'icônes et d'avatars).

## R-07 — Zone sûre et défilement

**Décision** : `<main>` reçoit `pb-24 lg:pb-0` et la barre d'onglets `pb-[env(safe-area-inset-bottom)]` ; elle est `fixed inset-x-0 bottom-0` sous 1024 px.
**Raison** : FR-008 ; aucune chevauchement avec le bouton « Enregistrer » collant de la SPEC 002 (qui se place au-dessus de la barre via un décalage `bottom-[76px]` fourni par la coque : variable CSS `--tabbar-h`).

## R-08 — Lien d'évitement

**Décision** : premier enfant du `bo-shell`, visible au focus (`sr-only focus:not-sr-only`), cible `#content` posée sur `<main tabindex="-1">`.
**Raison** : FR-010 ; contournement des blocs répétés (WCAG 2.4.1).

## R-09 — Écran « Plus » sur grand écran

**Décision** : la route `more` a une garde qui redirige vers `/` si la fenêtre fait ≥ 1024 px au moment de la navigation, et un écouteur CSS masque son contenu sinon ; en cas de redimensionnement sur la page, un effet de routage renvoie au tableau de bord.
**Raison** : FR-009 ; l'URL ne reste pas sur une page vide.
**Alternatives** : laisser « Plus » affichée sur PC (doublon du menu, incohérent).
