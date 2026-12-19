# Quickstart — validation de la SPEC 001.1

Prérequis : `docker compose -f infra/compose.dev.yml up -d` (PostgreSQL, Mailpit) ; `cd api && ./mvnw spring-boot:run` ; `cd web && npm run start:admin` (4300).

1. Ouvrir `http://localhost:4300/forgot-password`, saisir un e-mail de compte actif : écran « Vérifiez votre boîte e-mail ». Même écran avec une adresse inconnue (US1.1, SC-002).
2. Ouvrir le lien reçu dans Mailpit (http://localhost:8025) : arrivée sur « Nouveau mot de passe », connecté (US1.2).
3. Saisir 10+ caractères identiques dans les deux champs : arrivée sur le tableau de bord, autres sessions fermées (US1.3, SC-004).
4. Rouvrir le même lien : « Ce lien n'est plus valable » + « Recevoir un nouveau lien » (SC-003).
5. Vérifier champs différents / moins de 10 caractères : message, rien d'enregistré.
6. Répéter en arabe (RTL) à 390 px et 1440 px, sans défilement horizontal de 360 à 1920 px (SC-005).

Automatisé : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ; Playwright `forgot-password.spec.ts` (mobile et desktop).
Contrats et modèle : [contracts/auth-api-delta.md](contracts/auth-api-delta.md), [data-model.md](data-model.md).
