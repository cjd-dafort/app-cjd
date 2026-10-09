## Contexte technique propre à la spec
- Aucun changement d'API ni de base : la coque ne lit que `GET /api/auth/me` (rôle, nom, initiales) et `GET /api/admin/settings/summary` (compteur « à compléter »).
- Composants réutilisables dans `web/projects/ui` (préfixe `ui-`) : `ui-icon`, `ui-badge`, `ui-avatar`. Composants de la coque dans `web/projects/admin/src/app/layout/` (préfixe `bo-`) : `bo-shell`, `bo-sidebar`, `bo-tab-bar`, `bo-page-header`, page `more`.
- Navigation : un seul fichier `layout/navigation.ts` (groupes, entrées, icône, route, rôles, onglet mobile, onglet trésorier) lu par un `NavigationService` qui filtre selon le rôle (`SessionService`) et les écrans livrés.
- Bascule PC/mobile en CSS seulement (`lg:` Tailwind, 1024 px), sans `BreakpointObserver`.
- Routes : `bo-shell` devient le parent des routes protégées (`login` et `login/link/:token` restent hors coque). La barre actuelle de `app.ts` disparaît ; la liste de liens provisoire de `pages/home` aussi.
- Jetons à ajouter à `tokens.css` et `docs/design/jetons.md` pour le menu sombre (texte clair sur `navy`, texte atténué, séparateur, fond d'icône) ; contrastes ≥ 4,5:1 vérifiés.
- Écarts assumés à la maquette : entrées du menu latéral à 44 px (maquette : 38 px) ; décalage de l'indicateur actif en propriété logique.
- Tests : Vitest (filtrage par rôle, entrées visibles, `aria-current`, déconnexion, lien d'évitement) et axe à 390 px et 1440 px pour la coque et chaque composant `ui` créé.
