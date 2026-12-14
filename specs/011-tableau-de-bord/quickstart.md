# Quickstart — SPEC 011

1. `docker compose -f infra/compose.dev.yml up -d`, puis `cd api && ./mvnw spring-boot:run` et `node scripts/seed-demo.mjs`. (SPEC 025 : remplacé par `CJD_DEMO_MODE=true` au démarrage de l'API)
2. `cd web && npm run start:admin` → http://localhost:4300/admin/ ; se connecter en administrateur.
3. Accueil : « Bonjour, <prénom> », « N choses demandent votre attention », liste « À faire » ; chaque ligne ouvre l'écran de traitement (messages, éditeur d'action ou d'actualité, paramètres, caisse filtrée « En attente »).
4. Lire tous les messages nouveaux et compléter la traduction : les lignes correspondantes disparaissent au retour.
5. Desktop (≥ 1024 px) : tableau « Actions <année> », « Messages récents », « Activité de l'équipe » ; mobile : « Dernières modifications » sous les raccourcis.
6. Se connecter en éditeur : ni paramètres, ni constat, ni finance. En trésorier : seulement dépenses rejetées et cotisations en retard, pas d'actions ni de messages.
7. Administrateur → Réglages → « Journal d'activité » : filtrer par période et par auteur.
8. Vérifications : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; `npm run e2e -- dashboard`.
