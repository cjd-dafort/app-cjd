# Validation de bout en bout — Cartes de membre

Ce guide décrit comment prouver que la fonctionnalité marche. Il ne contient pas de code d'implémentation (voir `tasks.md`).

## Prérequis

- Services de dev : `docker compose -f infra/compose.dev.yml up -d` (PostgreSQL, Mailpit)
- Données de démonstration : `node scripts/seed-demo.mjs` (au moins un membre du registre, un compte Trésorier, un compte Éditeur) (SPEC 025 : remplacé par `CJD_DEMO_MODE=true` au démarrage de l'API)
- Ports : API `8080`, site `4200`, backoffice `4300`

## Scénario 1 — Émission et aperçu (US1)

1. Se connecter au backoffice comme **Trésorier** (`http://localhost:4300`).
2. Ouvrir « Finances › Cartes » ; choisir un membre actif ; téléverser une photo ; cliquer « Générer ».
3. **Attendu** : un aperçu recto-verso s'affiche avant tout envoi ; le numéro suit le format de `data-model.md`.
4. Répéter sur un téléphone (390 px) puis sur un écran de 1440 px : **attendu** le même parcours, sans défilement horizontal.

## Scénario 2 — Unicité par exercice (FR-004, data-model)

1. Tenter une seconde émission pour le même membre et le même exercice.
2. **Attendu** : `409`, message « Une carte valide existe déjà ; réémettre ? ».

## Scénario 3 — Vérification publique (US3)

1. Ouvrir le lien de vérification de la carte (dans une fenêtre privée, sans session).
2. **Attendu** : « Carte valide », nom, numéro, photo ; page lisible en FR (`/fr/verifier/...`) et en AR (`/ar/verifier/...`) avec mise en page RTL.
3. Modifier un caractère du jeton.
4. **Attendu** : « Carte inconnue », sans nom ni photo, même réponse que pour un jeton inexistant.

## Scénario 4 — Révocation (US2)

1. Révoquer la carte depuis la fiche.
2. Rouvrir le lien public.
3. **Attendu** : « Carte révoquée » ; aucune donnée sur le membre.

## Scénario 5 — Rôles (US4, FR-005)

1. Se connecter comme **Éditeur**, appeler `GET /api/admin/cartes`.
2. **Attendu** : `403`. Écran Cartes absent du menu.

## Scénario 6 — Limitation de débit (FR-011)

1. Envoyer plus de requêtes que la limite sur `/api/public/cartes/x`.
2. **Attendu** : `429`.

## Vérifications automatiques

```bash
cd api && ./mvnw verify           # Testcontainers, Modulith, tests de rôle et de fuite de données
cd web && npm run build && npm test
cd web && npx playwright test cards --project=mobile --project=desktop
```

**Attendu** : tous verts ; Lighthouse « mobile 4G lente » et « desktop » sur la page de vérification : LCP < 2,5 s, accessibilité ≥ 95 (SC-004).
