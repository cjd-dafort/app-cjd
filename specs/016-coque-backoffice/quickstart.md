# Quickstart: Coque du backoffice

## Prérequis

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && ./mvnw spring-boot:run          # session et compteur
cd web && npm run start:admin             # http://localhost:4300/admin/
```

## Validation manuelle

1. Se connecter (lien dans Mailpit) en **administrateur** à 390 px : la barre d'onglets affiche Accueil et Plus ; « Plus » liste Page d'accueil, Paramètres du site, Utilisateurs, Voir le site, Se déconnecter.
2. Passer à 1440 px : le menu latéral apparaît, l'entrée courante est marquée ; revenir à 390 px sans perdre la page.
3. Se connecter en **éditeur** : ni « Paramètres du site » ni « Utilisateurs ».
4. Tab depuis le début de page : « Aller au contenu » en premier.
5. Comparer à l'artifact distant : *BoSidebar*, *BoTabbar*, *BO · Mobile · Plus*.

## Tests automatiques

```bash
cd web && npm run build && npm test
npx playwright test e2e/navigation.spec.ts
```

## Correspondance scénarios → tests

| Scénario | Test |
|---|---|
| US1.1 barre d'onglets | `bo-tab-bar.spec.ts` |
| US1.2 / 1.3 écran « Plus » | `more.spec.ts` |
| US1.4 pastille | `navigation.service.spec.ts` |
| US2 menu latéral, bascule | `bo-sidebar.spec.ts`, `navigation.spec.ts` (Playwright) |
| US3 rôles | `navigation.service.spec.ts` |
| US4 compte | `bo-sidebar.spec.ts`, `more.spec.ts` |
| US5 clavier, axe | `bo-shell.spec.ts` |
